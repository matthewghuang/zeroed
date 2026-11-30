export default function memberLabel(email: string, currentUserEmail: string | null): string {
  return email === currentUserEmail ? "You" : email;
}
