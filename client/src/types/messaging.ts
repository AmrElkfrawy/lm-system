import type { Person } from './course'

export type ChatRequest = { id: number; sender: Person; created_at: string }

type MessagePreview = {
  id: number
  sender: Person
  text: string
  attachment_type: 'image' | 'pdf' | 'word' | null
  is_deleted: boolean
  created_at: string
}

export type Message = MessagePreview & {
  attachment: string | null
  is_edited: boolean
}

export type Conversation = {
  id: number
  other_participant: Person
  unread_count: number
  latest_message: MessagePreview | null
}

// Sent by /ws/chat/
export type ChatEvent = { event: string; conversation_id?: number }
