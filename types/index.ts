export type Profile = {
  id: string;
  uid: number;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  created_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  status?: "sending" | "failed";
};

export type ConversationItem = {
  id: string;
  partner: Profile;
  last_message_at: string;
  last_message_preview: string | null;
  last_message_sender: string | null;
  unread: number;
};

export const PROFILE_COLUMNS = "id,uid,username,display_name,bio,avatar_url,created_at";
