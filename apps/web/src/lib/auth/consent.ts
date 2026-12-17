import {createServerFn} from '@tanstack/react-start';
import {getRequestHeaders} from '@tanstack/react-start/server';
import {consentInput, consentDecisionInput} from '@inelcom/auth/consent';
import {getPortalBackend} from './backend.server';

export const reviewConsent = createServerFn({method: 'GET'})
	.validator(consentInput)
	.handler(async ({data}) => {
		return getPortalBackend().consent.review(getRequestHeaders(), data.query);
	});
export const decideConsent = createServerFn({method: 'POST'})
	.validator(consentDecisionInput)
	.handler(async ({data}) => {
		return getPortalBackend().consent.decide(getRequestHeaders(), data);
	});
