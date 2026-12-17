export type PasswordStroke = {usage: number; modifiers: number};

// Host text is determined by its keyboard layout. This first encoder supports
// US ANSI printable ASCII only; it produces a HID plan, not unverified firmware
// bytecode or storage addresses. Never attach its input/output to diagnostics.
export function preparePassword(text: string): PasswordStroke[] {
	if (text.length < 1 || text.length > 64) {
		throw new Error('Usa entre 1 y 64 caracteres para esta primera versión.');
	}
	const unshifted = "-=[]\\;'`,./";
	const shifted = '_+{}|:"~<>?';
	const usages = [45, 46, 47, 48, 49, 51, 52, 53, 54, 55, 56];
	return Array.from(text, character => {
		const code = character.charCodeAt(0);
		if (code >= 97 && code <= 122) {
			return {usage: code - 97 + 4, modifiers: 0};
		}
		if (code >= 65 && code <= 90) {
			return {usage: code - 65 + 4, modifiers: 2};
		}
		if (character >= '1' && character <= '9') {
			return {usage: Number(character) + 29, modifiers: 0};
		}
		if (character === '0') {
			return {usage: 39, modifiers: 0};
		}
		if (character === ' ') {
			return {usage: 44, modifiers: 0};
		}
		const digitShift = '!@#$%^&*()'.indexOf(character);
		if (digitShift >= 0) {
			return {usage: digitShift + 30, modifiers: 2};
		}
		const plain = unshifted.indexOf(character);
		const shift = shifted.indexOf(character);
		const usage = usages[plain >= 0 ? plain : shift];
		if (usage !== undefined) {
			return {usage, modifiers: plain >= 0 ? 0 : 2};
		}
		throw new Error(
			'El texto incluye caracteres no compatibles con US ANSI. No se ha preparado la macro.'
		);
	});
}
