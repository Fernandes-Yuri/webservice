import { moderationRoute } from '@/lib/moderation-route'
export const GET = (request: Request) => moderationRoute(request, 'activity')
