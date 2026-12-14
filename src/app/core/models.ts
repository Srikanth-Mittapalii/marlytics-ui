export type Role = 'Owner' | 'Admin' | 'Editor' | 'Approver' | 'Viewer';
export type ChannelKey = 'instagram' | 'facebook' | 'linkedin' | 'youtube';
export type PostStatus = 'draft' | 'in_review' | 'changes_requested' | 'approved' | 'scheduled' | 'publishing' | 'published' | 'partially_published' | 'failed' | 'cancelled';

export interface Problem { status: number; code: string; detail: string; errors?: string[]; issues?: Issue[]; correlationId?: string; currentVersion?: number }
export type PlatformRole = 'superadmin' | 'admin';
export interface User { id: string; name: string; email: string; platformRole?: PlatformRole }

/** Platform administration (super admin / admin). */
export interface PlatformOverview {
  role: PlatformRole; organizations: number; workspaces: number; admins: number | null; users: number | null;
  organizationsByType: Record<string, number>; recent: PlatformAuditEntry[];
}
export interface PlatformAuditEntry { _id: string; at: string; actorName?: string; action: string; target: string; detail?: string }
export interface PlatformAdmin { id: string; name: string; email: string; role: PlatformRole; disabled: boolean; createdAt: string; lastLoginAt: string | null; organizations: number }
export interface PlatformUser { id: string; name: string; email: string; platformRole: PlatformRole | null; disabled: boolean; workspaces: number; createdAt: string; lastLoginAt: string | null }
export interface PlatformWorkspace {
  id: string; name: string; industry: string; customerType: string; country: string; createdAt: string; organization: string | null; orgId: string | null;
  owner: { name: string; email: string } | null; members: { name?: string; email?: string; role: Role }[];
}
export interface Organization { _id: string; name: string; type: string; contactName?: string; contactEmail?: string; notes?: string; createdByName: string; createdAt: string; workspaces: number }
export interface OrganizationDetail extends Omit<Organization, 'workspaces'> { workspaces: PlatformWorkspace[] }
export const ORG_TYPES = [{ key: 'agency', name: 'Agency' }, { key: 'company', name: 'Company' }, { key: 'individual', name: 'Individual' }, { key: 'other', name: 'Other' }];
export interface Session { accessToken: string; refreshToken: string; expiresIn: number; user: User }
export interface WorkspaceSummary { id: string; name: string; industry: string; customerType: string; role: Role }
export interface Workspace {
  _id: string; name: string; customerType: string; industry: string; country: string; timezone: string; currency: string; languages: string[]; goals: string[];
  approvalRequired: boolean; autoApproveLowRisk: boolean; dataResidency: string; version: number;
}
export interface Member { userId: string; name: string; email: string; role: Role; since: string }
export interface Profile { version: number; fields: Record<string, string>; confirmed: Record<string, boolean> }
export interface AuditEntry { _id: string; at: string; actorName?: string; action: string; target: string; detail?: string; source: string }

export interface ChannelCapability { key: ChannelKey; name: string; publish: string; note: string; metrics: Record<string, boolean>; rules: { captionMax: number; titleMax?: number } }
export interface ChannelAccount { _id: string; channel: ChannelKey; displayName: string; status: string; tokenExpiresInDays: number; createdAt: string }

export interface Media { type: 'image' | 'video'; name: string; ratio: string; sizeMB: number; durationSec?: number; mediaId?: string }
export interface Issue { channel: string; level: 'error' | 'warning' | 'info'; code: string; message: string }
export interface ChannelState { state: 'pending' | 'published' | 'failed' | 'cancelled'; platformPostId?: string; error?: string; attempts?: number; at?: string }
export interface Post {
  _id: string; title: string; caption: string; category: string; channels: ChannelKey[]; variants: { channel: ChannelKey; caption: string }[];
  media: Media[]; link?: string; status: PostStatus; issues: Issue[]; scheduledAt?: string; createdBy: string; createdByName?: string; version: number;
  approval?: { decidedByName?: string; decidedAt: string; decision: string; note?: string }; channelStatus: Partial<Record<ChannelKey, ChannelState>>;
  history?: { at: string; by: string; action: string; note?: string }[]; updatedAt: string;
}
export interface PostInput { title: string; caption: string; category: string; channels: ChannelKey[]; variants?: { channel: ChannelKey; caption: string }[]; media: Media[]; link?: string }
export interface Job { _id: string; postId: string; channel: ChannelKey; state: string; attempts: number; lastError?: string; errorKind?: string; platformPostId?: string; updatedAt: string; nextAttemptAt: string }

export interface Comment {
  _id: string; version: number; postTitle: string; channel: ChannelKey; author: string; text: string; at: string; intent: string; intentLabel: string;
  lead: boolean; sensitive: boolean; humanRequired: boolean; urgent: boolean; sentiment: string; confidence: number; matched: string[];
  status: 'new' | 'drafted' | 'replied' | 'resolved'; assignedTo?: string;
  draft?: { text: string; by: 'template' | 'human'; usedFacts: string[]; missingFacts: string[] };
  reply?: { text: string; sentBy: string; sentAt: string; responseMinutes: number };
}
export interface InboxSummary { total: number; open: number; leads: number; leadLabel: string; urgent: number; sensitive: number; avgResponseMinutes: number | null; byIntent: { intent: string; count: number }[] }

export interface Overview {
  days: number; timezone: string; currency: string; leadLabel: string; posts: number;
  totals: Record<string, number | null>;
  replies: { count: number; leadReplies: number; medianResponseMinutes: number | null };
  byChannel: (Record<string, any> & { channel: ChannelKey; name: string; posts: number; notProvided: string[] })[];
}
export interface Recommendation { kind: string; title: string; detail: string; confidence: string; evidence: { sampleSize: number; totalPosts: number; value: number; baseline: number; liftPercent: number; periodDays: number } }
export interface Recommendations { status: 'ok' | 'insufficient_data'; have?: number; needed?: number; message?: string; items: Recommendation[] }
export interface TopPost { postId: string; title: string; channel: ChannelKey; category: string; publishedAt: string; metrics: Record<string, number | null>; engagement: number; engagementRate: number | null }
export interface Heatmap { timezone: string; cells: { day: string; hour: number; posts: number; avgEngagementRate: number }[] }

/** Mirrors libs/contracts permissions in the API. The API enforces; the UI only hides what a role cannot do. */
const PERMISSIONS: Record<string, Role[]> = {
  'content.write': ['Owner', 'Admin', 'Editor'],
  'content.publishWithoutApproval': ['Owner', 'Admin'],
  'approvals.decide': ['Owner', 'Admin', 'Approver'],
  'engagement.reply': ['Owner', 'Admin', 'Editor'],
  'engagement.send': ['Owner', 'Admin', 'Approver'],
  'channels.manage': ['Owner', 'Admin'],
  'members.manage': ['Owner', 'Admin'],
  'profile.write': ['Owner', 'Admin', 'Editor'],
  'settings.write': ['Owner', 'Admin']
};
export type Permission = keyof typeof PERMISSIONS;
export const can = (role: Role | null | undefined, p: string) => !!role && (PERMISSIONS[p] || []).includes(role);

export const INDUSTRIES = [
  { key: 'healthcare', name: 'Healthcare & Wellness' }, { key: 'retail', name: 'Retail & E-commerce' }, { key: 'b2b', name: 'B2B Services & SaaS' },
  { key: 'education', name: 'Education' }, { key: 'hospitality', name: 'Hospitality & Food' }, { key: 'realestate', name: 'Real Estate' }, { key: 'general', name: 'General / Creator' }
];
export const CATEGORIES: Record<string, string[]> = {
  healthcare: ['Awareness', 'Service information', 'Doctor spotlight', 'Patient education', 'Health camp', 'Seasonal'],
  retail: ['Product showcase', 'Educational', 'User-generated', 'Behind the scenes', 'Discount', 'Limited-time offer', 'Product launch', 'Festival'],
  b2b: ['Thought leadership', 'Case study', 'Educational', 'Product update', 'Webinar', 'Hiring', 'Product launch'],
  education: ['Student success story', 'Campus life', 'Educational', 'Faculty spotlight', 'Admissions open', 'Event'],
  hospitality: ['Menu showcase', 'Behind the scenes', 'Guest stories', 'Chef spotlight', 'Festival', 'Limited-time offer'],
  realestate: ['Property tour', 'Neighbourhood guide', 'Market update', 'Client story', 'Open house', 'New listing'],
  general: ['Educational', 'Brand story', 'Product showcase', 'Behind the scenes', 'User-generated', 'Limited-time offer', 'Seasonal']
};
export const CHANNEL_NAMES: Record<ChannelKey, string> = { instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn', youtube: 'YouTube' };
export const STATUS_LABEL: Record<string, [string, string]> = {
  draft: ['Draft', ''], in_review: ['In review', 'badge-warning'], changes_requested: ['Changes requested', 'badge-danger'], approved: ['Approved', 'badge-info'],
  scheduled: ['Scheduled', 'badge-primary'], publishing: ['Publishing', 'badge-info'], published: ['Published', 'badge-success'],
  partially_published: ['Partially published', 'badge-warning'], failed: ['Failed', 'badge-danger'], cancelled: ['Cancelled', 'badge-muted'],
  queued: ['Queued', 'badge-info'], running: ['Running', 'badge-primary'], new: ['New', 'badge-info'], drafted: ['Drafted', 'badge-warning'], replied: ['Replied', 'badge-success'], resolved: ['Resolved', 'badge-muted']
};
