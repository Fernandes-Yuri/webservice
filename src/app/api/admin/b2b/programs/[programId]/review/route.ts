import { b2bLimitsRoute } from '@/lib/b2b-limits-route'

export const POST = async (
  request: Request,
  context: { params: Promise<{ programId: string }> },
) => {
  const { programId } = await context.params
  return b2bLimitsRoute(request, 'program-review', programId)
}
