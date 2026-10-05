import { moderationRoute } from '@/lib/moderation-route'
export const GET = (request: Request) => moderationRoute(request, 'ips')
export const POST = (request: Request) => moderationRoute(request, 'ips')
export const DELETE = (request: Request) => moderationRoute(request, 'ips')
