export function validateSquadQuery(query = {}) {
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 80) : '';
  const role = typeof query.role === 'string' ? query.role.trim() : 'All';
  const sort = ['cost', 'name', 'age'].includes(query.sort) ? query.sort : 'cost';
  const dir = query.dir === 'asc' || query.dir === 'desc' ? query.dir : sort === 'cost' ? 'desc' : 'asc';
  return { search, role, sort, dir };
}
