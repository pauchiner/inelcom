export function isCanonicalResourceRequest(
	requestUrl: string,
	resourceUrl: string
): boolean {
	return new URL(requestUrl).origin === new URL(resourceUrl).origin;
}

export function exceedsRequestLimit(
	contentLength: string | null,
	maximumBytes: number
): boolean {
	if (!contentLength) {
		return false;
	}
	const length = Number(contentLength);
	return Number.isInteger(length) && length > maximumBytes;
}
