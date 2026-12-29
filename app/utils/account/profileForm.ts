import {
  profileIssues,
  toProfileName,
  type OwnProfile,
  type ProfileIssue,
  type ProfileRequest
} from "@@/models/Profile"

export interface FormProfile {
  name: string
}

export function toFormProfile(profile: OwnProfile): FormProfile {
  return { name: profile.name ?? "" }
}

export function toProfile(form: FormProfile): ProfileRequest {
  return { name: toProfileName(form.name) }
}

export function formProfileIssues(form: FormProfile): ProfileIssue[] {
  return profileIssues(toProfile(form).name)
}

export function isValidFormProfile(form: FormProfile): boolean {
  return formProfileIssues(form).length === 0
}
