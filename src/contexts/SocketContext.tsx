"use client";

import type React from "react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { getRoleHomePath } from "@/app/(Authentication)/components/data";
import { useToast } from "@/components/ToastContext";
import { clearApiCache } from "@/lib/api";
import { formatRoleLabel, formatStageLabel } from "@/lib/formatters";
import { getSocketUrl } from "@/lib/socket";
import { useAuth } from "./AuthContext";

interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  onlineUserIds: number[];
  isUserOnline: (userId?: number | null) => boolean;
}

export const SocketContext = createContext<SocketContextValue>({
  socket: null,
  isConnected: false,
  onlineUserIds: [],
  isUserOnline: () => false,
});

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<number[]>([]);
  const activeSocketRef = useRef<Socket | null>(null);
  const activeUserIdRef = useRef<number | null>(null);

  const isUserOnline = (targetUserId?: number | null) => {
    if (!targetUserId) return false;
    return onlineUserIds.includes(targetUserId);
  };

  const userRef = useRef(user);
  userRef.current = user;
  const refreshUserRef = useRef(refreshUser);
  refreshUserRef.current = refreshUser;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

  const userId = user?.user_id ?? null;
  const userRole = user?.role ?? null;

  useEffect(() => {
    if (!userId) {
      if (activeSocketRef.current) {
        activeSocketRef.current.disconnect();
        activeSocketRef.current = null;
        activeUserIdRef.current = null;
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    let isMounted = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;

    async function fetchSessionToken(): Promise<string | null> {
      try {
        const res = await fetch("/api/auth/token", { cache: "no-store" });
        if (!res.ok) return null;
        const data = (await res.json()) as { token?: string | null };
        return data?.token ?? null;
      } catch {
        return null;
      }
    }

    const handleWakeOrOnline = () => {
      if (!isMounted) return;
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      const sock = activeSocketRef.current;
      if (!sock) return;

      if (sock.connected) {
        sock.emit("ping");
        return;
      }

      void fetchSessionToken().then((validToken) => {
        if (validToken && isMounted && activeSocketRef.current && !activeSocketRef.current.connected) {
          activeSocketRef.current.connect();
        }
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        handleWakeOrOnline();
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("focus", handleWakeOrOnline);
      window.addEventListener("online", handleWakeOrOnline);
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    async function initSocket() {
      try {
        const token = await fetchSessionToken();

        if (!token || !isMounted) return;

        // If a socket is already active for this exact user, reuse it
        if (activeSocketRef.current?.connected && activeUserIdRef.current === userId) {
          return;
        }

        // If user changed, disconnect previous socket first
        if (activeSocketRef.current) {
          activeSocketRef.current.disconnect();
          activeSocketRef.current = null;
        }

        let initialToken: string | null = token;

        const socketInstance = io(getSocketUrl(), {
          auth: (cb) => {
            if (initialToken) {
              const firstToken = initialToken;
              initialToken = null;
              cb({ token: `Bearer ${firstToken}` });
              return;
            }
            void fetchSessionToken().then((latestToken) => {
              const activeToken = latestToken || token;
              cb(activeToken ? { token: `Bearer ${activeToken}` } : {});
            });
          },
          transports: ["websocket", "polling"],
          withCredentials: true,
          reconnection: true,
          reconnectionAttempts: Number.POSITIVE_INFINITY,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 5000,
        });

        socketInstance.onAny((eventName: string) => {
          if (!eventName.startsWith("presence:") && eventName !== "pong") {
            clearApiCache();
          }
        });

        socketInstance.on("connect", () => {
          if (!isMounted) return;
          setIsConnected(true);
          console.log(`[Socket] Connected: ${socketInstance.id} (User: ${userId}, Role: ${userRole})`);

          if (pingTimer) clearInterval(pingTimer);
          pingTimer = setInterval(() => {
            if (socketInstance.connected) {
              socketInstance.emit("ping");
            }
          }, 25000);

          socketInstance.emit("presence:get_online");
        });

        socketInstance.on("presence:state", (data?: { onlineUserIds?: number[] }) => {
          if (data?.onlineUserIds) {
            setOnlineUserIds(data.onlineUserIds);
          }
        });

        socketInstance.on("presence:user_online", (data?: { userId?: number }) => {
          const userId = data?.userId;
          if (typeof userId === "number") {
            setOnlineUserIds((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
          }
        });

        socketInstance.on("presence:user_offline", (data?: { userId?: number }) => {
          const userId = data?.userId;
          if (typeof userId === "number") {
            setOnlineUserIds((prev) => prev.filter((id) => id !== userId));
          }
        });

        socketInstance.on("disconnect", (reason) => {
          if (!isMounted) return;
          if (pingTimer) {
            clearInterval(pingTimer);
            pingTimer = null;
          }
          setIsConnected(false);
          console.warn(`[Socket] Disconnected (Reason: ${reason})`);

          if (reason === "io server disconnect") {
            if (reconnectTimer) clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(() => {
              if (!isMounted) return;
              void fetchSessionToken().then((validToken) => {
                if (
                  validToken &&
                  isMounted &&
                  activeSocketRef.current === socketInstance &&
                  !socketInstance.connected
                ) {
                  socketInstance.connect();
                }
              });
            }, 1500);
          }
        });

        // Global lifecycle notifications
        socketInstance.on("user:role_promoted", (data?: { userId?: number; studentName?: string }) => {
          const isStaff = ["ADMIN", "COORDINATOR", "GRANTOR"].includes(userRef.current?.role || "");
          const isMe = data?.userId ? userRef.current?.user_id === data.userId : !isStaff;

          if (isMe) {
            showToastRef.current("🎉 Congratulations! You have been officially promoted to Scholar!", "success");
            refreshUserRef.current().then((freshUser) => {
              if (
                typeof window !== "undefined" &&
                freshUser?.role === "SCHOLAR" &&
                window.location.pathname.startsWith("/Applicants")
              ) {
                const target = getRoleHomePath(freshUser);
                setTimeout(() => {
                  if (window.location.pathname.startsWith("/Applicants")) {
                    window.location.href = target;
                  }
                }, 1200);
              }
            });
          } else if (isStaff) {
            const student = data?.studentName || "An applicant";
            showToastRef.current(`${student} has signed their agreement and is now officially a Scholar.`, "success");
          }
        });

        socketInstance.on("staff:created", (data: { email?: string; role?: string }) => {
          if (userRef.current?.role === "ADMIN") {
            const roleLabel = formatRoleLabel(data?.role);
            showToastRef.current(
              `New staff account created for ${data?.email || "Employee"} (${roleLabel}).`,
              "success",
            );
          }
        });

        socketInstance.on("user:status_updated", (data: { isActive?: boolean; userId?: number }) => {
          if (data?.isActive === false && userRef.current?.user_id === data.userId) {
            showToastRef.current(
              "Your account has been deactivated. Please contact support if you need assistance.",
              "error",
            );
          }
        });

        socketInstance.on("application:submitted", (data: { trackName?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current(`New application submitted for ${data?.trackName || "scholarship track"}.`, "success");
          }
        });

        socketInstance.on("document:confirmed_by_applicant", (data: { studentName?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current(`${data?.studentName || "An applicant"} confirmed their document details.`, "success");
          }
        });

        socketInstance.on("document:changes_requested", (data: { reason?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current("Document revision request sent to applicant.", "info");
          } else {
            showToastRef.current(
              `Document revisions requested: ${data?.reason || "Please review and re-upload required files."}`,
              "warning",
            );
          }
        });

        socketInstance.on("document:verified", () => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current("Document verified successfully. Application has moved to Under Review.", "success");
          } else {
            showToastRef.current("Your documents have been verified! Your application is now Under Review.", "success");
          }
        });

        socketInstance.on(
          "application:stage_updated",
          (data: { stage?: string; newStage?: string; status?: string; studentName?: string }) => {
            const rawStage = data?.stage || data?.newStage;
            // Suppress duplicate notification if it was immediately triggered by document verification
            if (rawStage === "Document Verification Complete") {
              return;
            }
            const stageLabel = formatStageLabel(rawStage || data?.status);
            const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
            const isStaff = staffRoles.includes(userRef.current?.role || "");

            if (isStaff) {
              const subject = data?.studentName ? `${data.studentName}'s application` : "Application";
              showToastRef.current(`${subject} has moved to ${stageLabel}.`, "success");
            } else {
              showToastRef.current(`Your application has moved to ${stageLabel}.`, "success");
            }
          },
        );

        socketInstance.on("interview:scheduled", (data?: { studentName?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            const student = data?.studentName ? ` for ${data.studentName}` : "";
            showToastRef.current(`Interview meeting scheduled successfully${student}.`, "success");
          } else {
            showToastRef.current("An interview meeting has been scheduled for your application.", "info");
          }
        });

        socketInstance.on("interview:reschedule_requested", () => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current("An applicant submitted a request to reschedule their interview.", "info");
          }
        });

        socketInstance.on("interview:rescheduled", () => {
          showToastRef.current("Interview meeting has been rescheduled.", "info");
        });

        socketInstance.on("interview:cancelled", () => {
          showToastRef.current("An interview meeting was cancelled.", "warning");
        });

        socketInstance.on("interview:completed", () => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current("Interview marked as completed.", "success");
          } else {
            showToastRef.current("Your interview has been marked as completed.", "success");
          }
        });

        socketInstance.on("interview:no_show", () => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current("Interview marked as no-show.", "warning");
          } else {
            showToastRef.current("Your scheduled interview was marked as a no-show.", "warning");
          }
        });

        socketInstance.on("contract:created", (data?: { studentName?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            const student = data?.studentName ? ` for ${data.studentName}` : "";
            showToastRef.current(`Scholarship agreement generated${student}.`, "success");
          } else {
            showToastRef.current("Your scholarship agreement is ready for review and signing!", "info");
          }
        });

        socketInstance.on("contract:changes_requested", () => {
          showToastRef.current("Revisions have been requested on the scholarship agreement.", "warning");
        });

        socketInstance.on("contract:signed", (data?: { studentName?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            const student = data?.studentName ? ` by ${data.studentName}` : "";
            showToastRef.current(`The scholarship agreement has been signed${student}.`, "success");
          } else {
            showToastRef.current("Scholarship agreement signed successfully!", "success");
          }
        });

        socketInstance.on("forum:comment_notification", (data: { postTitle?: string; authorName?: string }) => {
          showToastRef.current(
            `${data?.authorName || "Someone"} replied to your discussion: "${data?.postTitle || "Forum post"}"`,
            "info",
          );
        });

        socketInstance.on(
          "baseline:prospectus_processed",
          (data?: { subjectsCount?: number; studentName?: string }) => {
            const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
            if (staffRoles.includes(userRef.current?.role || "")) {
              const student = data?.studentName ? ` for ${data.studentName}` : "";
              showToastRef.current(
                `Curriculum prospectus extracted (${data?.subjectsCount ?? 0} subjects)${student}.`,
                "success",
              );
            } else {
              showToastRef.current(
                `Your curriculum prospectus was extracted successfully with ${data?.subjectsCount ?? 0} subjects!`,
                "success",
              );
            }
          },
        );

        socketInstance.on("baseline:submitted_for_review", (data?: { studentName?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            const student = data?.studentName ? ` from ${data.studentName}` : "";
            showToastRef.current(`Academic baseline submitted for review${student}.`, "info");
          } else {
            showToastRef.current("Your academic baseline was submitted for coordinator review.", "info");
          }
        });

        socketInstance.on("baseline:frozen", (data?: { studentName?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            const student = data?.studentName ? ` for ${data.studentName}` : "";
            showToastRef.current(`Academic baseline frozen & locked${student}.`, "success");
          } else {
            showToastRef.current(
              "Your academic baseline curriculum has been verified and locked by your coordinator!",
              "success",
            );
          }
        });

        socketInstance.on("baseline:unfrozen", () => {
          showToastRef.current("Academic baseline unlocked for curriculum modifications.", "warning");
        });

        socketInstance.on("school:created", (data?: { school_name?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current(`New institution proposed: ${data?.school_name || "School"}`, "info");
          }
        });

        socketInstance.on("program:created", (data?: { program_name?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current(`New academic program proposed: ${data?.program_name || "Program"}`, "info");
          }
        });

        socketInstance.on("school_grading:created", (data?: { school_name?: string }) => {
          const staffRoles = ["ADMIN", "COORDINATOR", "GRANTOR"];
          if (staffRoles.includes(userRef.current?.role || "")) {
            showToastRef.current(`New institution grading system created: ${data?.school_name || "School"}`, "info");
          }
        });

        socketInstance.on("school_grading:verified", (data?: { school_name?: string }) => {
          showToastRef.current(`Institution grading system verified: ${data?.school_name || "School"}`, "success");
        });

        activeSocketRef.current = socketInstance;
        activeUserIdRef.current = userId;
        setSocket(socketInstance);
      } catch (err) {
        console.error("Failed to initialize real-time socket:", err);
      }
    }

    initSocket();

    return () => {
      isMounted = false;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (typeof window !== "undefined") {
        window.removeEventListener("focus", handleWakeOrOnline);
        window.removeEventListener("online", handleWakeOrOnline);
      }
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
      if (activeSocketRef.current) {
        activeSocketRef.current.disconnect();
        activeSocketRef.current = null;
        activeUserIdRef.current = null;
        setSocket(null);
        setIsConnected(false);
      }
    };
  }, [userId, userRole]);

  return (
    <SocketContext.Provider value={{ socket, isConnected, onlineUserIds, isUserOnline }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}

export function useSocketEvent<T = unknown>(event: string, handler: (data: T) => void) {
  const { socket } = useSocket();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!socket) return;

    const eventListener = (data: T) => {
      clearApiCache();
      handlerRef.current?.(data);
    };

    socket.on(event, eventListener);

    return () => {
      socket.off(event, eventListener);
    };
  }, [socket, event]);
}
