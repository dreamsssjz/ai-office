// server/routes/employees.js
import { requireAuth } from '../auth.js'
import { fetchEmployees } from '../services/sessions.js'

export default async function employeeRoutes(fastify) {
  // GET /api/employees
  fastify.get('/api/employees', { preHandler: requireAuth }, async () => {
    const employees = await fetchEmployees()
    return { updatedAt: Date.now(), employees }
  })

  // GET /api/employees/:id
  fastify.get('/api/employees/:id', { preHandler: requireAuth }, async (request, reply) => {
    const employees = await fetchEmployees()
    const emp = employees.find(e => e.id === request.params.id)
    if (!emp) return reply.code(404).send({ error: 'Employee not found' })
    return emp
  })
}
