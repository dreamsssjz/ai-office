// server/routes/employees.js
import { requireAuth } from '../auth.js'
import { fetchEmployees, fetchEmployee } from '../services/sessions.js'

// Room metadata (static config)
const ROOMS = [
  { id: 'working', title: '工位区',  icon: '🖥️',  color: '#4ade80', bg: '#0a1a0a' },
  { id: 'meeting', title: '会议室',  icon: '📋',  color: '#facc15', bg: '#1a1400' },
  { id: 'gym',     title: '休息区',  icon: '☕',  color: '#60a5fa', bg: '#0a0f1a' },
  { id: 'offline', title: '离线区',  icon: '💤',  color: '#4b5563', bg: '#111827' },
]

export default async function employeeRoutes(fastify) {
  // GET /api/employees
  fastify.get('/api/employees', { preHandler: requireAuth }, async (request) => {
    const role = request.user?.role ?? 'guest'
    const employees = await fetchEmployees(role)
    return { updatedAt: Date.now(), employees }
  })

  // GET /api/employees/:id
  fastify.get('/api/employees/:id', { preHandler: requireAuth }, async (request, reply) => {
    const role = request.user?.role ?? 'guest'
    const emp = await fetchEmployee(request.params.id, role)
    if (!emp) return reply.code(404).send({ error: 'Employee not found' })
    return emp
  })

  // GET /api/rooms
  fastify.get('/api/rooms', { preHandler: requireAuth }, async (request) => {
    const role = request.user?.role ?? 'guest'
    const employees = await fetchEmployees(role)
    const rooms = ROOMS.map(room => ({
      ...room,
      employeeIds: employees.filter(e => e.roomId === room.id).map(e => e.id),
    }))
    return rooms
  })
}
