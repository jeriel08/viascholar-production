"use client";

import { Bell, Loader2, Mail, MessageSquare, Send } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { type DeadlineComplianceItem, sendDeadlineFollowUp } from "@/lib/api/deadlines";

interface ContactMissingScholarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targets: DeadlineComplianceItem[];
  onSent: () => void;
}

function buildDefaultMessage(targets: DeadlineComplianceItem[]): string {
  if (targets.length === 1) {
    const item = targets[0];
    const reqText = item.requirement_type === "GRADES" ? "Term Grades (CCG)" : "Enrollment (COR & SOA)";
    const dueLabel = new Date(item.due_date).toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const firstName = item.scholar.name.split(" ")[0] || "there";
    return `Hi ${firstName}, we noticed you have not submitted your ${reqText} yet (due ${dueLabel}). Could you share an update on why it hasn't been submitted yet or when your school will release your documents?`;
  }
  return "Hi! We noticed your requirement submission is still pending past the deadline. Please let us know if you are experiencing any delays with your school registrar, or submit your documents in the portal when available.";
}

export function ContactMissingScholarDialog({
  open,
  onOpenChange,
  targets,
  onSent,
}: ContactMissingScholarDialogProps) {
  const [message, setMessage] = useState("");
  const [sendChat, setSendChat] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);
  const [sendNotification, setSendNotification] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && targets.length > 0) {
      setMessage(buildDefaultMessage(targets));
      setSendChat(true);
      setSendEmail(true);
      setSendNotification(true);
      setError("");
    }
  }, [open, targets]);

  const isSingle = targets.length === 1;
  const primary = targets[0];

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sending || targets.length === 0) return;

    const trimmed = message.trim();
    if (!trimmed) {
      setError("Please enter a message for the scholar.");
      return;
    }
    if (!sendChat && !sendEmail && !sendNotification) {
      setError("Please select at least one notification channel.");
      return;
    }

    setSending(true);
    setError("");
    try {
      const grouped = new Map<number, number[]>();
      for (const item of targets) {
        const list = grouped.get(item.deadline_id) ?? [];
        list.push(item.scholar.profile_id);
        grouped.set(item.deadline_id, list);
      }

      await Promise.all(
        Array.from(grouped.entries()).map(([deadline_id, scholar_profile_ids]) =>
          sendDeadlineFollowUp({
            deadline_id,
            scholar_profile_ids,
            message: trimmed,
            send_chat: sendChat,
            send_email: sendEmail,
            send_notification: sendNotification,
          }),
        ),
      );

      toast.success(
        isSingle
          ? `Follow-up sent to ${primary.scholar.name}.`
          : `Follow-up sent to ${targets.length} selected entries.`,
      );
      onOpenChange(false);
      onSent();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to send follow-up.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-lg rounded-2xl border-line bg-white">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-tint text-navy">
              <MessageSquare className="size-4.5" />
            </span>
            <div>
              <DialogTitle className="text-base font-bold text-navy">
                {isSingle ? `Contact ${primary.scholar.name}` : `Contact ${targets.length} Pending Submissions`}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Ask why requirements haven&apos;t been submitted yet via Direct Chat, Email, and In-App Alert.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {isSingle && primary && (
            <div className="rounded-xl border border-line bg-[#FAF9F7] p-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-navy">{primary.requirement_label}</span>
                <Badge variant="outline" className="text-[10px] font-semibold bg-white">
                  {primary.status_detail}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {primary.scholar.email || "No email"}
                {primary.scholar.phone_number ? ` · ${primary.scholar.phone_number}` : ""} ·{" "}
                {primary.scholar.school_name}
              </p>
              {primary.last_follow_up && (
                <p className="text-[11px] text-amber-800 pt-0.5">
                  Previously contacted on{" "}
                  {new Date(primary.last_follow_up.created_at).toLocaleDateString("en-PH", {
                    month: "short",
                    day: "numeric",
                  })}{" "}
                  ({primary.last_follow_up.channels.join(", ")})
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="followup-message" className="text-xs font-semibold text-navy">
              Message to Scholar{isSingle ? "" : "s"}
            </Label>
            <Textarea
              id="followup-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              placeholder="Write your follow-up inquiry..."
              className="text-xs leading-relaxed resize-none"
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold text-navy block">Delivery Channels</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label
                htmlFor="contact-channel-chat"
                className="flex items-center gap-2 rounded-lg border border-line bg-[#FAF9F7] px-3 py-2 text-xs cursor-pointer"
              >
                <Checkbox id="contact-channel-chat" checked={sendChat} onCheckedChange={(v) => setSendChat(v === true)} />
                <MessageSquare className="size-3.5 text-navy shrink-0" />
                <span className="font-medium text-navy">Direct Chat</span>
              </label>
              <label
                htmlFor="contact-channel-email"
                className="flex items-center gap-2 rounded-lg border border-line bg-[#FAF9F7] px-3 py-2 text-xs cursor-pointer"
              >
                <Checkbox
                  id="contact-channel-email"
                  checked={sendEmail}
                  onCheckedChange={(v) => setSendEmail(v === true)}
                />
                <Mail className="size-3.5 text-navy shrink-0" />
                <span className="font-medium text-navy">Email</span>
              </label>
              <label
                htmlFor="contact-channel-bell"
                className="flex items-center gap-2 rounded-lg border border-line bg-[#FAF9F7] px-3 py-2 text-xs cursor-pointer"
              >
                <Checkbox
                  id="contact-channel-bell"
                  checked={sendNotification}
                  onCheckedChange={(v) => setSendNotification(v === true)}
                />
                <Bell className="size-3.5 text-navy shrink-0" />
                <span className="font-medium text-navy">Bell Alert</span>
              </label>
            </div>
          </div>

          {error && <div className="rounded-lg bg-bad-bg px-3 py-2 text-xs font-medium text-bad">{error}</div>}

          <DialogFooter className="gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sending}
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={sending}
              className="h-9 rounded-lg bg-navy px-4 text-xs font-semibold text-white hover:bg-navy/90 gap-1.5"
            >
              {sending ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="size-3.5" />
                  Send Follow-Up
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
