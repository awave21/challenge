export interface User {
  id: number
  telegram_id: number
  username: string | null
  first_name: string | null
  last_name: string | null
  points: number
  is_blocked: boolean
  joined_at: string
  last_activity: string | null
  roles?: Array<{
    name: string
    level: number
    assigned_at: string
    assigned_by: number | null
    expires_at: string | null
  }>
  max_role_level?: number
}

export interface Challenge {
  id: number
  title: string
  description: string
  hashtag: string
  points: number
  date: string
  is_active: boolean
  created_at: string
}

export interface Submission {
  id: number
  user_id: number
  challenge_id: number
  message_text: string
  hashtags: string
  points_awarded: number
  submitted_at: string
}

export interface BannedWord {
  id: number
  word: string
  is_active: boolean
  created_at: string
}

export interface AdminSettings {
  id: number
  key: string
  value: string
  updated_at: string
}
