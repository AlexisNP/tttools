import { PROFILE_NAME_MAX, PROFILE_NAME_MIN, type ProfileIssue } from "@@/models/Profile"

const PROFILE_ISSUE_MESSAGES: Record<ProfileIssue["code"], string> = {
  name_length: `Le nom public doit faire de ${PROFILE_NAME_MIN} à ${PROFILE_NAME_MAX} caractères.`,
  name_at: "Le nom public ne peut pas contenir de « @ ».",
  name_removed: "Un modérateur a retiré ce nom public."
}

export function profileIssuesError(issues: ProfileIssue[]) {
  return fieldIssuesError(issues, PROFILE_ISSUE_MESSAGES, "Le profil n'est pas valide.")
}
