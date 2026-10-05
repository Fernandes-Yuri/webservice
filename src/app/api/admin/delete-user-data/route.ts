import { moderationRoute } from '@/lib/moderation-route'
export const POST = (request: Request) => moderationRoute(request, 'delete')
