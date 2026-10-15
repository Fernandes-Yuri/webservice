import { groceryEditorialRoute } from '@/lib/grocery-editorial-route'
export const GET = (request: Request) => groceryEditorialRoute(request, 'list')
export const POST = (request: Request) => groceryEditorialRoute(request, 'create')
