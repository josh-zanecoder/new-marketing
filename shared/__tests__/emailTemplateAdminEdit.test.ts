import { describe, expect, it } from 'vitest'
import {
  isAdminEmailTemplateEditorRole,
  sessionMayEditEmailTemplates
} from '../emailTemplateAdminEdit'

describe('isAdminEmailTemplateEditorRole', () => {
  it('accepts Admin role names', () => {
    expect(isAdminEmailTemplateEditorRole('Admin')).toBe(true)
    expect(isAdminEmailTemplateEditorRole(' administrator ')).toBe(true)
    expect(isAdminEmailTemplateEditorRole('ADMIN')).toBe(true)
  })

  it('rejects other CRM roles', () => {
    expect(isAdminEmailTemplateEditorRole('Marketing')).toBe(false)
    expect(isAdminEmailTemplateEditorRole('Loan Officer')).toBe(false)
    expect(isAdminEmailTemplateEditorRole('')).toBe(false)
  })
})

describe('sessionMayEditEmailTemplates', () => {
  it('allows Admin and sessions without a CRM role', () => {
    expect(sessionMayEditEmailTemplates({ tenantUserRole: 'Admin' })).toBe(true)
    expect(sessionMayEditEmailTemplates({ role: 'tenant' })).toBe(true)
  })

  it('blocks non-admin CRM roles', () => {
    expect(sessionMayEditEmailTemplates({ tenantUserRole: 'Marketing' })).toBe(false)
  })
})
