import { AppError } from '../../utils/AppError.js';
import { CATEGORY_ORDER } from './auction.constants.js';

export function validateSquadQuery(query = {}) {
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 80) : '';
  const role = typeof query.role === 'string' ? query.role.trim() : 'All';
  const sort = ['cost', 'name', 'age'].includes(query.sort) ? query.sort : 'cost';
  const dir = query.dir === 'asc' || query.dir === 'desc' ? query.dir : sort === 'cost' ? 'desc' : 'asc';
  return { search, role, sort, dir };
}

export function validateCategoryParam(category) {
  if (!CATEGORY_ORDER.includes(category)) {
    throw new AppError(400, 'Invalid auction category.', 'VALIDATION_ERROR');
  }
  return category;
}
