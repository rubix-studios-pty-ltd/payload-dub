import { type Access } from 'payload'

export const adminAccess: Access = ({ req }) => {
  return Boolean(req.user && req.user.collection === req.payload.config.admin.user)
}
