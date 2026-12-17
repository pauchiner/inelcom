import {createServerFn} from '@tanstack/react-start';
import {getRequestHeaders} from '@tanstack/react-start/server';
import {
	accessChangeInput,
	invitationIdInput,
	invitationInput
} from '@inelcom/auth/admin';
import {getPortalBackend} from './backend.server';

export const getAdminSnapshot = createServerFn({method: 'GET'}).handler(
	async () => {
		return getPortalBackend().admin.snapshot(getRequestHeaders());
	}
);
export const inviteMember = createServerFn({method: 'POST'})
	.validator(invitationInput)
	.handler(async ({data}) => {
		return getPortalBackend().admin.invite(getRequestHeaders(), data);
	});
export const resendInvitation = createServerFn({method: 'POST'})
	.validator(invitationIdInput)
	.handler(async ({data}) => {
		return getPortalBackend().admin.resend(getRequestHeaders(), data);
	});
export const cancelInvitation = createServerFn({method: 'POST'})
	.validator(invitationIdInput)
	.handler(async ({data}) => {
		return getPortalBackend().admin.cancel(getRequestHeaders(), data);
	});
export const changeMemberAccess = createServerFn({method: 'POST'})
	.validator(accessChangeInput)
	.handler(async ({data}) => {
		return getPortalBackend().admin.changeAccess(getRequestHeaders(), data);
	});
