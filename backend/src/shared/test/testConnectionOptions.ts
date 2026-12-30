/**
 * Opções das conexões dos testes. Com o commit síncrono, um disco ocupado
 * segura cada gravação até o WAL chegar ao disco, e os testes estouram o tempo
 * limite sem defeito algum. Os dados de teste são descartáveis.
 */
export const TEST_CONNECTION_OPTIONS = "-c synchronous_commit=off"
