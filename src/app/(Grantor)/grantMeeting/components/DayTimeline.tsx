"use client";

import {
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Lock,
  MoreHorizontal,
  RotateCcw,
  UserX,
  Video,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useMinuteClock } from "@/hooks/use-minute-clock";
import { ApiError } from "@/lib/api";
import { cancelInterview, completeInterview, markInterviewNoShow } from "@/lib/api/meetings";
import {
  formatHourLabel,
  formatTimeLabel,
  formatTimeRange,
  getLocalTimeZoneId,
  getTimeZoneShortLabel,
} from "./date-utils";
import {
  getMeetingStatusClass,
  getMeetingStatusLabel,
  getMeetingWindowState,
  isMeetingJoinable,
  type MeetingStatusLabel,
  type UIMeeting,
} from "./meeting-types";

interface DayTimelineProps {
  dayMeetings: UIMeeting[];
  selectedDate: Date;
  isSelectedToday: boolean;
  loading: boolean;
  loadError: string | null;
  onRetry: () => void;
  searchQuery: string;
  onBook?: () => void;
  onReschedule?: (meeting: UIMeeting) => void;
  onCancelled?: () => void;
  onOutcomeChanged?: () => void;
  onJumpToday: () => void;
}

type ActionMode = "complete" | "no_show" | "cancel";

const HOUR_H = 112;
const CARD_H = 100;

function openLink(raw: string) {
  const href = raw.startsWith("http") ? raw : `https://${raw}`;
  window.open(href, "_blank", "noopener,noreferrer");
}

function getStatusAccentClass(label: MeetingStatusLabel): string {
  if (label === "Completed") return "border-emerald-600";
  if (label === "Live now") return "border-emerald-500";
  if (label === "Grace period") return "border-amber-500";
  if (label === "No-Show") return "border-destructive";
  return "border-navy";
}

export function DayTimeline({
  dayMeetings,
  selectedDate,
  isSelectedToday,
  loading,
  loadError,
  onRetry,
  searchQuery,
  onBook,
  onReschedule,
  onCancelled,
  onOutcomeChanged,
  onJumpToday,
}: DayTimelineProps) {
  const [actionDialog, setActionDialog] = useState<{ meeting: UIMeeting; mode: ActionMode } | null>(null);
  const [actionNote, setActionNote] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [tzInfo, setTzInfo] = useState<{ id: string; label: string } | null>(null);
  const now = useMinuteClock();

  useEffect(() => {
    const id = getLocalTimeZoneId();
    setTzInfo({ id, label: getTimeZoneShortLabel(id) });
  }, []);

  const selectedLabel = isSelectedToday
    ? "TODAY"
    : selectedDate.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();
  const selectedFull = selectedDate.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  let startHour = 8;
  let endHour = 18;
  const minutesOf = (m: UIMeeting) => m.scheduledAt.getHours() * 60 + m.scheduledAt.getMinutes();
  if (dayMeetings.length > 0) {
    const mins = dayMeetings.map(minutesOf);
    const minStartHour = Math.floor(Math.min(...mins) / 60);
    const maxEndHour = Math.ceil(
      Math.max(...dayMeetings.map((m) => minutesOf(m) + (m.durationMinutes || 45))) / 60,
    );
    startHour = Math.max(0, minStartHour - 1);
    endHour = Math.min(24, Math.max(maxEndHour + 1, startHour + 6));
    if (endHour - startHour < 6) {
      startHour = Math.max(0, endHour - 6);
    }
  }
  const hoursArr = Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i);
  const trackHeight = (endHour - startHour) * HOUR_H;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const showNowLine = isSelectedToday && nowMinutes >= startHour * 60 && nowMinutes <= endHour * 60;
  const nowTop = ((nowMinutes - startHour * 60) / 60) * HOUR_H;

  function openActionDialog(meeting: UIMeeting, mode: ActionMode) {
    setActionDialog({ meeting, mode });
    setActionNote("");
    setActionError(null);
  }

  async function submitAction() {
    if (!actionDialog) return;
    const { meeting, mode } = actionDialog;
    if (meeting.applicationId == null) {
      setActionError("This meeting has no linked application to update.");
      return;
    }

    setSubmittingAction(true);
    setActionError(null);
    const trimmed = actionNote.trim() || undefined;
    try {
      if (mode === "complete") {
        await completeInterview(meeting.applicationId, { notes: trimmed, meeting_id: meeting.id });
        setActionDialog(null);
        setActionNote("");
        onOutcomeChanged?.();
      } else if (mode === "no_show") {
        await markInterviewNoShow(meeting.applicationId, { reason: trimmed, meeting_id: meeting.id });
        setActionDialog(null);
        setActionNote("");
        onOutcomeChanged?.();
      } else {
        await cancelInterview(meeting.applicationId, { reason: trimmed, meeting_id: meeting.id });
        setActionDialog(null);
        setActionNote("");
        onCancelled?.();
      }
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Could not update the meeting. Please try again.");
    } finally {
      setSubmittingAction(false);
    }
  }

  return (
    <>
      <Card className="min-h-0 rounded-[20px]! shadow-va-sm">
        <CardContent className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-6 md:p-7">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="mb-1 text-xs font-bold tracking-[0.08em] text-warn">{selectedLabel}</p>
              <h2 className="truncate text-xl font-bold text-navy! md:text-2xl">{selectedFull}</h2>
              {tzInfo && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Times shown in {tzInfo.id} · {tzInfo.label}
                </p>
              )}
            </div>
            {!isSelectedToday && (
              <Button
                type="button"
                variant="secondary"
                className="h-9 shrink-0 rounded-full px-4 text-sm!"
                onClick={onJumpToday}
              >
                Today
              </Button>
            )}
          </div>

          {loading ? (
            <div className="flex flex-col gap-3 py-2">
              {["s1", "s2", "s3", "s4"].map((k) => (
                <div key={k} className="flex items-center gap-3 rounded-xl bg-tint p-4">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                  <Skeleton className="hidden h-4 flex-1 md:block" />
                  <Skeleton className="ml-auto h-8 w-20 rounded-full" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div className="flex flex-col items-center gap-4 py-14 text-center">
              <CalendarDays className="size-10 text-muted-foreground" />
              <div>
                <p className="text-base font-semibold">Could not load meetings</p>
                <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
              </div>
              <Button type="button" className="h-11 px-5 text-sm!" onClick={onRetry}>
                <RotateCcw className="size-4" />
                Try again
              </Button>
            </div>
          ) : dayMeetings.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 py-16 text-center">
              <CalendarDays className="size-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {searchQuery ? "No matching meetings on this day." : "No meetings scheduled for this day."}
              </p>
              {!searchQuery && onBook && (
                <Button type="button" className="mt-2 h-11 px-5 text-sm!" onClick={onBook}>
                  <CalendarDays className="size-4" />
                  Book a meeting
                </Button>
              )}
            </div>
          ) : (
            <div className="flex pt-2 pb-10">
              <div className="relative w-14 shrink-0" style={{ height: trackHeight }}>
                {hoursArr.slice(0, -1).map((h) => (
                  <span
                    key={h}
                    className="absolute right-2.5 text-xs font-semibold text-muted-foreground"
                    style={{ top: (h - startHour) * HOUR_H - 7 }}
                  >
                    {formatHourLabel(h)}
                  </span>
                ))}
                {showNowLine && (
                  <span
                    className="absolute right-2.5 rounded-full bg-amber px-2 py-0.5 text-[0.68rem] font-bold whitespace-nowrap text-navy"
                    style={{ top: nowTop - 10 }}
                  >
                    {formatTimeLabel(nowMinutes)}
                  </span>
                )}
              </div>
              <div className="relative flex-1 border-l border-line" style={{ height: trackHeight }}>
                {hoursArr.map((h) => (
                  <div
                    key={h}
                    className="absolute right-0 left-0 border-t border-tint"
                    style={{ top: (h - startHour) * HOUR_H }}
                  />
                ))}
                {showNowLine && (
                  <div className="absolute right-0 left-0 z-[2] h-0.5 bg-amber" style={{ top: nowTop }}>
                    <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-amber" />
                  </div>
                )}
                {dayMeetings.map((m) => {
                  const mins = minutesOf(m);
                  const top = ((mins - startHour * 60) / 60) * HOUR_H + 6;
                  const label = getMeetingStatusLabel(m, now);
                  const rawStatus = (m.rawStatus ?? "").toUpperCase();
                  const windowState = getMeetingWindowState(m, now);
                  const isCompleted = rawStatus === "COMPLETED";
                  const isNoShow = rawStatus === "NO_SHOW";
                  const isActiveWindow = windowState === "live" || windowState === "grace";
                  const isExpired = !isCompleted && !isNoShow && windowState === "expired";
                  const joinable = isMeetingJoinable(m, now);
                  const hasStaffMenu =
                    !isCompleted &&
                    Boolean(
                      (onReschedule && !isNoShow) ||
                        onOutcomeChanged ||
                        (onCancelled && !isNoShow),
                    );

                  return (
                    <div
                      key={m.id}
                      className={`absolute right-3 left-4 flex flex-col justify-between gap-2 rounded-xl border-l-4 bg-tint px-3.5 py-2.5 ${getStatusAccentClass(label)}`}
                      style={{ top, minHeight: CARD_H }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 flex-1 truncate text-sm font-bold text-navy">{m.title}</p>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <Badge
                              variant="secondary"
                              className={`h-6 px-2.5 text-xs! ${getMeetingStatusClass(label)}`}
                            >
                              {label}
                            </Badge>
                            {hasStaffMenu && (
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    className="size-7 rounded-lg text-muted-foreground hover:bg-white/80 hover:text-navy"
                                    aria-label={`More actions for ${m.applicantName}`}
                                  >
                                    <MoreHorizontal className="size-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48 bg-white!">
                                  {onReschedule && !isNoShow && !isExpired && (
                                    <DropdownMenuItem onClick={() => onReschedule(m)}>
                                      <CalendarClock className="size-3.5" />
                                      Reschedule
                                    </DropdownMenuItem>
                                  )}
                                  {onOutcomeChanged && !isActiveWindow && !isExpired && (
                                    <DropdownMenuItem
                                      disabled={m.applicationId == null}
                                      onClick={() => openActionDialog(m, "complete")}
                                    >
                                      <CheckCircle2 className="size-3.5 text-emerald-700" />
                                      {isNoShow ? "Override as Completed" : "Mark Completed"}
                                    </DropdownMenuItem>
                                  )}
                                  {((onOutcomeChanged && !isNoShow && !isExpired) || (onCancelled && !isNoShow)) &&
                                    ((onReschedule && !isNoShow && !isExpired) ||
                                      (onOutcomeChanged && !isActiveWindow && !isExpired)) && (
                                      <DropdownMenuSeparator />
                                    )}
                                  {onOutcomeChanged && !isNoShow && !isExpired && (
                                    <DropdownMenuItem
                                      variant="destructive"
                                      disabled={m.applicationId == null}
                                      onClick={() => openActionDialog(m, "no_show")}
                                    >
                                      <UserX className="size-3.5" />
                                      Mark No-Show
                                    </DropdownMenuItem>
                                  )}
                                  {onCancelled && !isNoShow && (
                                    <DropdownMenuItem
                                      variant="destructive"
                                      disabled={m.applicationId == null}
                                      onClick={() => openActionDialog(m, "cancel")}
                                    >
                                      <XCircle className="size-3.5" />
                                      Cancel meeting
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </div>
                        </div>

                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {formatTimeRange(m.scheduledAt, m.durationMinutes)} ({m.durationMinutes} min) · with{" "}
                          {m.applicantName}
                          {m.scheduledBy ? ` · by ${m.scheduledBy}` : ""}
                        </p>

                        {(isCompleted || isNoShow) && m.notes && (
                          <p className="mt-1 line-clamp-1 text-xs text-muted-foreground italic">{m.notes}</p>
                        )}
                      </div>

                      {/* Contextual Primary Action Row (1–2 actions max) */}
                      {!isCompleted && (
                        <div className="flex flex-wrap items-center gap-2">
                          {isNoShow ? (
                            onReschedule ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 bg-white text-xs!"
                                onClick={() => onReschedule(m)}
                              >
                                <CalendarClock className="size-3.5" />
                                Schedule New Interview
                              </Button>
                            ) : null
                          ) : isExpired ? (
                            onOutcomeChanged ? (
                              <>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 border-emerald-200 bg-white text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800!"
                                  disabled={m.applicationId == null}
                                  onClick={() => openActionDialog(m, "complete")}
                                >
                                  <CheckCircle2 className="size-3.5" />
                                  Mark Completed
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 border-red-200 bg-white text-xs text-destructive hover:bg-red-50 hover:text-destructive!"
                                  disabled={m.applicationId == null}
                                  onClick={() => openActionDialog(m, "no_show")}
                                >
                                  <UserX className="size-3.5" />
                                  Mark No-Show
                                </Button>
                              </>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                                <Lock className="size-3.5" />
                                Meeting room closed
                              </span>
                            )
                          ) : (
                            <>
                              {joinable && m.meetingLink ? (
                                <Button
                                  type="button"
                                  variant={windowState === "live" ? "default" : "outline"}
                                  size="sm"
                                  className={
                                    windowState === "live"
                                      ? "h-8 bg-emerald-600 text-xs! text-white hover:bg-emerald-700"
                                      : "h-8 bg-white text-xs!"
                                  }
                                  onClick={() => openLink(m.meetingLink as string)}
                                >
                                  <Video className="size-3.5" />
                                  Join Meeting
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 bg-white text-xs!"
                                  disabled
                                  title="No meeting link available yet"
                                >
                                  <Video className="size-3.5" />
                                  Join Meeting
                                </Button>
                              )}
                              {onOutcomeChanged && isActiveWindow && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-8 border-emerald-200 bg-white text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800!"
                                  disabled={m.applicationId == null}
                                  onClick={() => openActionDialog(m, "complete")}
                                >
                                  <CheckCircle2 className="size-3.5" />
                                  Mark Completed
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Confirmation Modal for Completed / No-Show / Cancel */}
      <Dialog
        open={actionDialog !== null}
        onOpenChange={(open) => {
          if (!open && !submittingAction) {
            setActionDialog(null);
            setActionNote("");
            setActionError(null);
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl p-6">
          {actionDialog && (
            <>
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-navy">
                  {actionDialog.mode === "complete"
                    ? "Mark Interview Completed"
                    : actionDialog.mode === "no_show"
                      ? "Mark Interview as No-Show"
                      : "Cancel Scheduled Interview"}
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  {actionDialog.meeting.title} ·{" "}
                  {formatTimeRange(actionDialog.meeting.scheduledAt, actionDialog.meeting.durationMinutes)}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 py-2">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {actionDialog.mode === "complete"
                    ? "Declaring this interview completed will close and lock the Google Meet room and unlock endorsement/approval without warnings."
                    : actionDialog.mode === "no_show"
                      ? "Marking this interview as a no-show will close and lock the Google Meet room and notify the applicant. You can reschedule or override later if needed."
                      : "Cancelling will remove the Google Calendar invite, lock the Google Meet room, and return the application to review."}
                </p>
                <Input
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder={
                    actionDialog.mode === "complete"
                      ? "Evaluation or completion remarks (optional)"
                      : actionDialog.mode === "no_show"
                        ? "No-show reason or note (optional)"
                        : "Cancellation reason (optional)"
                  }
                  className="h-9 text-sm!"
                  aria-label="Interview action remarks"
                />
                {actionError && <p className="text-xs font-medium text-destructive">{actionError}</p>}
              </div>

              <DialogFooter className="gap-2 sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submittingAction}
                  onClick={() => {
                    setActionDialog(null);
                    setActionNote("");
                    setActionError(null);
                  }}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant={actionDialog.mode === "complete" ? "default" : "destructive"}
                  className={actionDialog.mode === "complete" ? "bg-emerald-600 text-white hover:bg-emerald-700" : ""}
                  disabled={submittingAction}
                  onClick={() => void submitAction()}
                >
                  {submittingAction
                    ? "Saving…"
                    : actionDialog.mode === "complete"
                      ? "Confirm Completed"
                      : actionDialog.mode === "no_show"
                        ? "Confirm No-Show"
                        : "Confirm Cancellation"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
