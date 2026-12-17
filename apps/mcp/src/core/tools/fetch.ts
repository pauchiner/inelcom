import type {KnowledgeRepository} from '../repository';
import type {KnowledgeEntry} from '../schema';
import {resolveKnowledge} from './resolve';

export type FetchKnowledgeInput = {
	id: string;
};

export type FetchKnowledgeResult =
	| {ok: true; entry: KnowledgeEntry}
	| {ok: false; message: string};

export function fetchKnowledge(
	repository: KnowledgeRepository,
	input: FetchKnowledgeInput
): FetchKnowledgeResult {
	if (input.id.trim().length > 120) {
		return {
			ok: false,
			message: 'El identificador de la entrada es demasiado largo.'
		};
	}
	const entry = repository.get(input.id);
	if (entry) {
		return {ok: true, entry};
	}

	const suggestions = resolveKnowledge(repository, input.id)
		.candidates.slice(0, 3)
		.map(candidate => `${candidate.id} (${candidate.title})`);

	const hint =
		suggestions.length > 0
			? ` Prueba con: ${suggestions.join(', ')}.`
			: ' Usa search para buscar por texto.';

	return {
		ok: false,
		message: `No existe ninguna entrada con el identificador "${input.id}".${hint}`
	};
}
