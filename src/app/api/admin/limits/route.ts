import { b2bLimitsRoute } from '@/lib/b2b-limits-route'

export const GET = (request: Request) => b2bLimitsRoute(request, 'limits')
export const PATCH = (request: Request) => b2bLimitsRoute(request, 'limits')
