import knowledgeJson from '../generated/knowledge.json';
import searchIndexJson from '../generated/knowledge-index.json';
import {knowledgeBundleSchema} from './schema';
import {createRepository} from './repository';
import {loadSearchIndex} from './search';

export const knowledgeBundle = knowledgeBundleSchema.parse(knowledgeJson);
export const repository = createRepository(knowledgeBundle);
export const searchIndex = loadSearchIndex(searchIndexJson);
