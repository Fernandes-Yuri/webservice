import { moderationRoute } from '@/lib/moderation-route'
export const GET = (request: Request) => moderationRoute(request, 'restriction')
export const POST = (request: Request) => moderationRoute(request, 'restriction')
export const DELETE = (request: Request) => moderationRoute(request, 'restriction')
