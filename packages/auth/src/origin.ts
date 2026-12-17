/** Follow a local dev server's port without trusting arbitrary request origins. */
export function resolvePortalOrigin(
	configuredUrl: string,
	requestUrl: string,
	development: boolean
) {
	if (!development) {
		return configuredUrl;
	}
	const configured = new URL(configuredUrl);
	const request = new URL(requestUrl);
	if (
		!['localhost', '127.0.0.1', '[::1]'].includes(configured.hostname) ||
		request.hostname !== configured.hostname ||
		!['http:', 'https:'].includes(request.protocol)
	) {
		return configuredUrl;
	}
	return request.origin;
}
