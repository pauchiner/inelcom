import {createServerFn} from '@tanstack/react-start';
import {getRequestHeaders} from '@tanstack/react-start/server';
import {getPortalBackend} from './backend.server';

export const getPortalViewer = createServerFn({method: 'GET'}).handler(
	async () => {
		const {auth, access} = getPortalBackend();
		const session = await auth.api.getSession({headers: getRequestHeaders()});
		if (!session) {
			return null;
		}
		const membership = await access.membership(session.user.id);
		if (!membership) {
			return null;
		}
		return {email: session.user.email, role: membership.role};
	}
);
