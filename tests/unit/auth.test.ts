import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ headers: new Headers(), redirect: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => state.headers }));
vi.mock('next/navigation', () => ({ redirect: state.redirect }));
import { chatGPTSignInPath, chatGPTSignOutPath, getChatGPTUser, requireChatGPTUser } from '../../app/chatgpt-auth';

beforeEach(() => { state.headers = new Headers(); });
describe('identità e accesso', () => {
  it('non autentica senza entrambi gli header obbligatori', async () => {
    expect(await getChatGPTUser()).toBeNull();
    state.headers.set('oai-authenticated-user-id', 'test-user');
    expect(await getChatGPTUser()).toBeNull();
  });
  it('decodifica un nome UTF-8 solo con il formato dichiarato', async () => {
    state.headers = new Headers({
      'oai-authenticated-user-id': 'test-user', 'oai-authenticated-user-email': 'test@example.test',
      'oai-authenticated-user-full-name': encodeURIComponent('Nicolò Test'),
      'oai-authenticated-user-full-name-encoding': 'percent-encoded-utf-8',
    });
    expect(await getChatGPTUser()).toMatchObject({ userId: 'test-user', displayName: 'Nicolò Test', fullName: 'Nicolò Test' });
    state.headers.delete('oai-authenticated-user-full-name-encoding');
    expect((await getChatGPTUser())?.displayName).toBe('test@example.test');
  });
  it('usa l’email se il nome contiene una codifica non valida', async () => {
    state.headers = new Headers({
      'oai-authenticated-user-id': 'test-user', 'oai-authenticated-user-email': 'test@example.test',
      'oai-authenticated-user-full-name': '%E0%A4%A',
      'oai-authenticated-user-full-name-encoding': 'percent-encoded-utf-8',
    });
    expect((await getChatGPTUser())?.fullName).toBeNull();
  });
  it('richiede l’accesso e conserva un ritorno interno', async () => {
    await requireChatGPTUser('/?view=saved');
    expect(state.redirect).toHaveBeenCalledWith('/signin-with-chatgpt?return_to=%2F%3Fview%3Dsaved');
  });
  it.each(['https://evil.test', '//evil.test', '/\\evil.test', '/signin-with-chatgpt', '/signout-with-chatgpt', '/callback?x=1'])('neutralizza il ritorno %s', path => {
    expect(chatGPTSignInPath(path)).toBe('/signin-with-chatgpt?return_to=%2F');
    expect(chatGPTSignOutPath(path)).toBe('/signout-with-chatgpt?return_to=%2F');
  });
  it('conserva percorso, query e frammento di una destinazione interna', () => {
    expect(chatGPTSignInPath('/viaggi?city=Roma#tappe')).toBe('/signin-with-chatgpt?return_to=%2Fviaggi%3Fcity%3DRoma%23tappe');
  });
});
