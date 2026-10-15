import { groceryEditorialRoute } from '@/lib/grocery-editorial-route'
type Context = { params: Promise<{ id: string }> }
export async function GET(request: Request, context: Context) {
  return groceryEditorialRoute(request, 'history', (await context.params).id)
}
export async function POST(request: Request, context: Context) {
  return groceryEditorialRoute(request, 'publish', (await context.params).id)
}
export async function PUT(request: Request, context: Context) {
  return groceryEditorialRoute(request, 'release', (await context.params).id)
}
