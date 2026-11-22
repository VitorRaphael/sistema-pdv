/**
 * A leitura do QR e do endereço digitado — V2 Fase 2.
 *
 * É o pedaço do app onde um erro não dá sintoma explicável: o garçom aponta a
 * câmera, nada acontece, e não há nada na tela dizendo por quê. Por isso o
 * formato do QR do PDV está trancado aqui, caractere a caractere, junto com o
 * teste de `tests/ui/test_pareamento_na_tela.py` do outro lado — os dois lêem
 * a mesma linha de `docs/mobile/contrato-da-api.md`.
 */

import { lerEnderecoDigitado, lerQr } from '../pareamento';

// Exatamente o que `ui/widgets/pareamento_card.py::url_de_pareamento` monta.
const QR_DO_PDV = 'gestorcomercial://parear?v=1&url=http://192.168.0.12:8000&token=abc123';

describe('lerQr', () => {
  it('lê o endereço e o token do QR publicado no contrato (sem papel = atendente)', () => {
    expect(lerQr(QR_DO_PDV)).toEqual({
      url: 'http://192.168.0.12:8000',
      token: 'abc123',
      papel: 'atendente',
    });
  });

  it('lê QR do totem com papel=totem', () => {
    expect(
      lerQr('gestorcomercial://parear?v=1&papel=totem&url=http://192.168.0.12:8000&token=tok999'),
    ).toEqual({
      url: 'http://192.168.0.12:8000',
      token: 'tok999',
      papel: 'totem',
    });
  });

  it('recusa QR com papel desconhecido devolvendo null', () => {
    expect(
      lerQr('gestorcomercial://parear?v=1&papel=cozinha&url=http://192.168.0.12:8000&token=tok'),
    ).toBeNull();
  });

  it('aceita o token urlsafe de verdade, com hífen e sublinhado', () => {
    // `secrets.token_urlsafe(32)` produz exatamente este alfabeto, e um deles
    // partido ao meio por um parse ingênuo daria 401 sem explicação.
    const token = 'xYz-123_abcDEF456ghi-JKL789mno_pqrSTU012vwx';
    expect(lerQr(`gestorcomercial://parear?v=1&url=http://10.0.0.5:8003&token=${token}`)?.token)
      .toBe(token);
  });

  it('recusa QR de outra coisa', () => {
    // O garçom vai apontar a câmera para nota fiscal, cardápio de concorrente
    // e adesivo de Pix. Nenhum deles pode virar um pareamento.
    expect(lerQr('https://nubank.com.br/pagar/abc')).toBeNull();
    expect(lerQr('00020126360014BR.GOV.BCB.PIX')).toBeNull();
  });

  it('recusa QR do sistema sem token', () => {
    expect(lerQr('gestorcomercial://parear?v=1&url=http://192.168.0.12:8000')).toBeNull();
  });

  it('recusa QR do sistema sem endereço', () => {
    expect(lerQr('gestorcomercial://parear?v=1&token=abc123')).toBeNull();
  });

  it('tira a barra do fim, que daria 404 na rota', () => {
    // As rotas são montadas com `${url}/api/v1/...`; a barra dupla não é a
    // mesma coisa para o servidor.
    expect(lerQr('gestorcomercial://parear?v=1&url=http://192.168.0.12:8000/&token=t')?.url)
      .toBe('http://192.168.0.12:8000');
  });
});

describe('lerEnderecoDigitado', () => {
  it('completa o esquema e a porta do contrato', () => {
    // O que o garçom vai digitar olhando a tela do PDV.
    expect(lerEnderecoDigitado('192.168.0.12')).toBe('http://192.168.0.12:8000');
  });

  it('respeita a porta digitada, que pode não ser a 8000', () => {
    // O servidor pula para a próxima livre até a 8010 quando a 8000 está
    // ocupada — cravar 8000 aqui deixaria esse PDV inalcançável.
    expect(lerEnderecoDigitado('192.168.0.12:8003')).toBe('http://192.168.0.12:8003');
  });

  it('aceita o endereço completo, copiado da tela', () => {
    expect(lerEnderecoDigitado('http://192.168.0.12:8000')).toBe('http://192.168.0.12:8000');
  });

  it('não inventa endereço a partir de espaço em branco', () => {
    expect(lerEnderecoDigitado('   ')).toBeNull();
    expect(lerEnderecoDigitado('')).toBeNull();
  });

  it('tira espaço das pontas, que o teclado do celular adiciona sozinho', () => {
    expect(lerEnderecoDigitado(' 192.168.0.12:8000 ')).toBe('http://192.168.0.12:8000');
  });
});
