export interface TelegramBotConfig {
  token: string
  webhookUrl?: string
  isActive: boolean
}

export interface TelegramUser {
  id: number
  is_bot: boolean
  first_name: string
  last_name?: string
  username?: string
  language_code?: string
}

export interface TelegramChat {
  id: number
  type: 'private' | 'group' | 'supergroup' | 'channel'
  title?: string
  username?: string
  first_name?: string
  last_name?: string
  description?: string
  invite_link?: string
  pinned_message?: TelegramMessage
  permissions?: TelegramChatPermissions
  slow_mode_delay?: number
  message_auto_delete_time?: number
  has_protected_content?: boolean
  sticker_set_name?: string
  can_set_sticker_set?: boolean
  linked_chat_id?: number
  location?: TelegramChatLocation
}

export interface TelegramMessage {
  message_id: number
  from?: TelegramUser
  sender_chat?: TelegramChat
  date: number
  chat: TelegramChat
  forward_from?: TelegramUser
  forward_from_chat?: TelegramChat
  forward_from_message_id?: number
  forward_signature?: string
  forward_sender_name?: string
  forward_date?: number
  is_automatic_forward?: boolean
  reply_to_message?: TelegramMessage
  via_bot?: TelegramUser
  edit_date?: number
  has_protected_content?: boolean
  media_group_id?: string
  author_signature?: string
  text?: string
  entities?: TelegramMessageEntity[]
  animation?: TelegramAnimation
  audio?: TelegramAudio
  document?: TelegramDocument
  photo?: TelegramPhotoSize[]
  sticker?: TelegramSticker
  video?: TelegramVideo
  video_note?: TelegramVideoNote
  voice?: TelegramVoice
  caption?: string
  caption_entities?: TelegramMessageEntity[]
  contact?: TelegramContact
  dice?: TelegramDice
  game?: TelegramGame
  poll?: TelegramPoll
  venue?: TelegramVenue
  location?: TelegramLocation
  new_chat_members?: TelegramUser[]
  left_chat_member?: TelegramUser
  new_chat_title?: string
  new_chat_photo?: TelegramPhotoSize[]
  delete_chat_photo?: boolean
  group_chat_created?: boolean
  supergroup_chat_created?: boolean
  channel_chat_created?: boolean
  message_auto_delete_timer_changed?: TelegramMessageAutoDeleteTimerChanged
  migrate_to_chat_id?: number
  migrate_from_chat_id?: number
  pinned_message?: TelegramMessage
  invoice?: TelegramInvoice
  successful_payment?: TelegramSuccessfulPayment
  connected_website?: string
  passport_data?: TelegramPassportData
  proximity_alert_triggered?: TelegramProximityAlertTriggered
  video_chat_scheduled?: TelegramVideoChatScheduled
  video_chat_started?: TelegramVideoChatStarted
  video_chat_ended?: TelegramVideoChatEnded
  video_chat_participants_invited?: TelegramVideoChatParticipantsInvited
  web_app_data?: TelegramWebAppData
}

export interface TelegramMessageEntity {
  type: string
  offset: number
  length: number
  url?: string
  user?: TelegramUser
  language?: string
  custom_emoji_id?: string
}

export interface TelegramChatPermissions {
  can_send_messages?: boolean
  can_send_media_messages?: boolean
  can_send_polls?: boolean
  can_send_other_messages?: boolean
  can_add_web_page_previews?: boolean
  can_change_info?: boolean
  can_invite_users?: boolean
  can_pin_messages?: boolean
}

export interface TelegramChatLocation {
  location: TelegramLocation
  address: string
}

export interface TelegramLocation {
  longitude: number
  latitude: number
  horizontal_accuracy?: number
  live_period?: number
  heading?: number
  proximity_alert_radius?: number
}

export interface TelegramPhotoSize {
  file_id: string
  file_unique_id: string
  width: number
  height: number
  file_size?: number
}

export interface TelegramAnimation {
  file_id: string
  file_unique_id: string
  width: number
  height: number
  duration: number
  thumb?: TelegramPhotoSize
  file_name?: string
  mime_type?: string
  file_size?: number
}

export interface TelegramAudio {
  file_id: string
  file_unique_id: string
  duration: number
  performer?: string
  title?: string
  file_name?: string
  mime_type?: string
  file_size?: number
  thumb?: TelegramPhotoSize
}

export interface TelegramDocument {
  file_id: string
  file_unique_id: string
  thumb?: TelegramPhotoSize
  file_name?: string
  mime_type?: string
  file_size?: number
}

export interface TelegramSticker {
  file_id: string
  file_unique_id: string
  width: number
  height: number
  is_animated: boolean
  is_video: boolean
  thumb?: TelegramPhotoSize
  emoji?: string
  set_name?: string
  premium_animation?: TelegramFile
  mask_position?: TelegramMaskPosition
  custom_emoji_id?: string
  file_size?: number
}

export interface TelegramVideo {
  file_id: string
  file_unique_id: string
  width: number
  height: number
  duration: number
  thumb?: TelegramPhotoSize
  file_name?: string
  mime_type?: string
  file_size?: number
}

export interface TelegramVideoNote {
  file_id: string
  file_unique_id: string
  length: number
  duration: number
  thumb?: TelegramPhotoSize
  file_size?: number
}

export interface TelegramVoice {
  file_id: string
  file_unique_id: string
  duration: number
  mime_type?: string
  file_size?: number
}

export interface TelegramContact {
  phone_number: string
  first_name: string
  last_name?: string
  user_id?: number
  vcard?: string
}

export interface TelegramDice {
  emoji: string
  value: number
}

export interface TelegramGame {
  title: string
  description: string
  photo: TelegramPhotoSize[]
  text?: string
  text_entities?: TelegramMessageEntity[]
  animation?: TelegramAnimation
}

export interface TelegramPoll {
  id: string
  question: string
  options: TelegramPollOption[]
  total_voter_count: number
  is_closed: boolean
  is_anonymous: boolean
  type: string
  allows_multiple_answers: boolean
  correct_option_id?: number
  explanation?: string
  explanation_entities?: TelegramMessageEntity[]
  open_period?: number
  close_date?: number
}

export interface TelegramPollOption {
  text: string
  voter_count: number
}

export interface TelegramVenue {
  location: TelegramLocation
  title: string
  address: string
  foursquare_id?: string
  foursquare_type?: string
  google_place_id?: string
  google_place_type?: string
}

export interface TelegramFile {
  file_id: string
  file_unique_id: string
  file_size?: number
  file_path?: string
}

export interface TelegramMaskPosition {
  point: string
  x_shift: number
  y_shift: number
  scale: number
}

export interface TelegramMessageAutoDeleteTimerChanged {
  message_auto_delete_time: number
}

export interface TelegramInvoice {
  title: string
  description: string
  start_parameter: string
  currency: string
  total_amount: number
}

export interface TelegramSuccessfulPayment {
  currency: string
  total_amount: number
  invoice_payload: string
  shipping_option_id?: string
  order_info?: TelegramOrderInfo
  telegram_payment_charge_id: string
  provider_payment_charge_id: string
}

export interface TelegramOrderInfo {
  name?: string
  phone_number?: string
  email?: string
  shipping_address?: TelegramShippingAddress
}

export interface TelegramShippingAddress {
  country_code: string
  state: string
  city: string
  street_line1: string
  street_line2: string
  post_code: string
}

export interface TelegramPassportData {
  data: TelegramEncryptedPassportElement[]
  credentials: TelegramEncryptedCredentials
}

export interface TelegramEncryptedPassportElement {
  type: string
  data?: string
  phone_number?: string
  email?: string
  files?: TelegramPassportFile[]
  front_side?: TelegramPassportFile
  reverse_side?: TelegramPassportFile
  selfie?: TelegramPassportFile
  translation?: TelegramPassportFile[]
  hash: string
}

export interface TelegramPassportFile {
  file_id: string
  file_unique_id: string
  file_size: number
  file_date: number
}

export interface TelegramEncryptedCredentials {
  data: string
  hash: string
  secret: string
}

export interface TelegramProximityAlertTriggered {
  traveler: TelegramUser
  watcher: TelegramUser
  distance: number
}

export interface TelegramVideoChatScheduled {
  start_date: number
}

export interface TelegramVideoChatStarted {}

export interface TelegramVideoChatEnded {
  duration: number
}

export interface TelegramVideoChatParticipantsInvited {
  users: TelegramUser[]
}

export interface TelegramWebAppData {
  data: string
  button_text: string
}

export interface TelegramUpdate {
  update_id: number
  message?: TelegramMessage
  edited_message?: TelegramMessage
  channel_post?: TelegramMessage
  edited_channel_post?: TelegramMessage
  inline_query?: TelegramInlineQuery
  chosen_inline_result?: TelegramChosenInlineResult
  callback_query?: TelegramCallbackQuery
  shipping_query?: TelegramShippingQuery
  pre_checkout_query?: TelegramPreCheckoutQuery
  poll?: TelegramPoll
  poll_answer?: TelegramPollAnswer
  my_chat_member?: TelegramChatMemberUpdated
  chat_member?: TelegramChatMemberUpdated
  chat_join_request?: TelegramChatJoinRequest
}

export interface TelegramInlineQuery {
  id: string
  from: TelegramUser
  query: string
  offset: string
  chat_type?: string
  location?: TelegramLocation
}

export interface TelegramChosenInlineResult {
  result_id: string
  from: TelegramUser
  location?: TelegramLocation
  inline_message_id?: string
  query: string
}

export interface TelegramCallbackQuery {
  id: string
  from: TelegramUser
  message?: TelegramMessage
  inline_message_id?: string
  chat_instance: string
  data?: string
  game_short_name?: string
}

export interface TelegramShippingQuery {
  id: string
  from: TelegramUser
  invoice_payload: string
  shipping_address: TelegramShippingAddress
}

export interface TelegramPreCheckoutQuery {
  id: string
  from: TelegramUser
  currency: string
  total_amount: number
  invoice_payload: string
  shipping_option_id?: string
  order_info?: TelegramOrderInfo
}

export interface TelegramPollAnswer {
  poll_id: string
  user: TelegramUser
  option_ids: number[]
}

export interface TelegramChatMemberUpdated {
  chat: TelegramChat
  from: TelegramUser
  date: number
  old_chat_member: TelegramChatMember
  new_chat_member: TelegramChatMember
  invite_link?: TelegramChatInviteLink
}

export interface TelegramChatMember {
  status: string
  user: TelegramUser
  is_anonymous?: boolean
  custom_title?: string
  until_date?: number
  can_be_edited?: boolean
  can_post_messages?: boolean
  can_edit_messages?: boolean
  can_delete_messages?: boolean
  can_restrict_members?: boolean
  can_promote_members?: boolean
  can_change_info?: boolean
  can_invite_users?: boolean
  can_pin_messages?: boolean
  is_member?: boolean
  can_send_messages?: boolean
  can_send_media_messages?: boolean
  can_send_polls?: boolean
  can_send_other_messages?: boolean
  can_add_web_page_previews?: boolean
}

export interface TelegramChatInviteLink {
  invite_link: string
  creator: TelegramUser
  creates_join_request: boolean
  is_primary: boolean
  is_revoked: boolean
  name?: string
  expire_date?: number
  member_limit?: number
  pending_join_request_count?: number
}

export interface TelegramChatJoinRequest {
  chat: TelegramChat
  from: TelegramUser
  date: number
  bio?: string
  invite_link?: TelegramChatInviteLink
}

export interface TelegramBotInfo {
  id: number
  is_bot: boolean
  first_name: string
  username: string
  can_join_groups: boolean
  can_read_all_group_messages: boolean
  supports_inline_queries: boolean
}

export interface TelegramWebhookInfo {
  url: string
  has_custom_certificate: boolean
  pending_update_count: number
  ip_address?: string
  last_error_date?: number
  last_error_message?: string
  last_synchronization_error_date?: number
  max_connections?: number
  allowed_updates?: string[]
}

export interface TelegramChatAdministratorRights {
  is_anonymous: boolean
  can_manage_chat: boolean
  can_delete_messages: boolean
  can_manage_video_chats: boolean
  can_restrict_members: boolean
  can_promote_members: boolean
  can_change_info: boolean
  can_invite_users: boolean
  can_post_messages?: boolean
  can_edit_messages?: boolean
  can_pin_messages?: boolean
}

export interface ConnectedChannel {
  id: number
  title: string
  username?: string
  type: 'channel' | 'group' | 'supergroup'
  member_count?: number
  description?: string
  invite_link?: string
  is_active: boolean
  connected_at: string
  last_activity?: string
}

export interface TelegramApiResponse<T = any> {
  ok: boolean
  result?: T
  error_code?: number
  description?: string
}

// Типы для системы модерации
export interface ModerationWhitelist {
  id: number
  telegram_id: number
  username?: string
  first_name?: string
  last_name?: string
  reason?: string
  added_by_admin_id?: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ModerationViolation {
  id: number
  telegram_id: number
  username?: string
  violation_type: 'spam' | 'advertisement' | 'banned_word' | 'flood'
  message_text?: string
  detected_patterns: string[]
  severity: 1 | 2 | 3
  action_taken?: 'warning' | 'mute' | 'kick' | 'ban' | 'none'
  admin_notified: boolean
  auto_action: boolean
  created_at: string
}

export interface SpamPattern {
  id: number
  pattern_type: 'url' | 'keyword' | 'regex' | 'phone' | 'email'
  pattern_value: string
  description?: string
  severity: 1 | 2 | 3
  is_active: boolean
  created_by_admin_id?: number
  created_at: string
  updated_at: string
}

export interface ModerationSettings {
  id: number
  setting_key: string
  setting_value: string
  setting_type: 'string' | 'number' | 'boolean' | 'json'
  description?: string
  updated_by_admin_id?: number
  updated_at: string
}

export interface ModerationQueue {
  id: number
  telegram_id: number
  username?: string
  message_id?: number
  chat_id?: number
  message_text: string
  detected_issues: string[]
  priority: 1 | 2 | 3
  status: 'pending' | 'approved' | 'rejected' | 'auto_handled'
  reviewed_by_admin_id?: number
  admin_action?: string
  admin_comment?: string
  created_at: string
  reviewed_at?: string
}

export interface ModerationStats {
  whitelist_count: number
  violations_today: number
  violations_week: number
  active_patterns: number
  pending_reviews: number
  unique_violators_today: number
}

export interface SpamDetectionResult {
  is_spam: boolean
  is_advertisement: boolean
  contains_banned_words: boolean
  detected_patterns: string[]
  severity_score: number
  recommended_action: 'none' | 'warning' | 'mute' | 'review' | 'ban'
  bypass_whitelist: boolean
}

export interface ModerationAction {
  action: 'approve' | 'reject' | 'mute' | 'ban' | 'warn'
  duration_minutes?: number
  reason?: string
  notify_user?: boolean
}

export interface TelegramModerationNotification {
  message_id: number
  user_info: {
    telegram_id: number
    username?: string
    first_name?: string
  }
  violation_type: string
  message_text: string
  detected_issues: string[]
  severity: number
  recommended_action: string
}

export interface InlineKeyboardButton {
  text: string
  callback_data?: string
  url?: string
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][]
}

export interface TelegramSendMessageOptions {
  chat_id: number | string
  text: string
  parse_mode?: 'HTML' | 'Markdown' | 'MarkdownV2'
  reply_markup?: InlineKeyboardMarkup
  disable_web_page_preview?: boolean
  disable_notification?: boolean
}

// Типы для управления API токенами модерации
export interface ModerationApiToken {
  id: number
  provider: 'proxyapi'
  token: string
  description?: string
  is_active: boolean
  last_used?: string
  created_at: string
  updated_at: string
}

export interface ModerationApiConnectionStatus {
  provider: 'proxyapi'
  is_connected: boolean
  last_check: string
  error_message?: string
  response_time_ms?: number
  quota_remaining?: number
  quota_limit?: number
}

export interface ModerationApiTokenValidationResult {
  is_valid: boolean
  provider: 'proxyapi'
  error_message?: string
  quota_info?: {
    remaining: number
    limit: number
    reset_date?: string
  }
}