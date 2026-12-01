import type { MemberProfile } from "./api";

export default function memberLabel(member: MemberProfile, currentUserId: number | null = null): string {
  return member.id === currentUserId ? "You" : member.username ?? `Member #${member.id}`;
}
