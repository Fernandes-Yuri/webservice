import type { RetailSnapshot } from './grocery-retail'
import type { EditionSnapshot } from './grocery-editorial'
import { V2_CATALOG_COLUMNS, OFFER_COLUMNS, TRANSFER_LIMIT, TRANSFER_BYTES } from './grocery-transfer'

export function collectorKit(catalog: RetailSnapshot, edition: EditionSnapshot) {
  return {
    versao: 2, semana_id: edition.edition.id, semana: edition.edition.title,
    produtos: catalog.cards.filter(c => c.active).map(c => ({ produto_id: c.id, ingrediente_slug: c.linked_ingredient_slug, nome: c.name, embalagem: c.package_display, conteudo_embalagem: Number(c.package_net_value), unidade_embalagem: c.package_unit, imagem_url: c.image_url })),
    mercados: catalog.markets.filter(m => m.active).map(m => ({ mercado_id: m.id, nome: m.name, site: m.website_url })),
    links_conhecidos: edition.quotes.map(q => ({ produto_id: q.card_id, mercado_id: q.market_id, url_compra: q.product_store_url })),
    ingredientes_sem_produto: catalog.ingredients.filter(i => !catalog.cards.some(c => c.linked_ingredient_slug === i.slug && c.active)),
    colunas_catalogo: V2_CATALOG_COLUMNS, colunas_ofertas: OFFER_COLUMNS,
    limite_linhas: TRANSFER_LIMIT, limite_bytes: TRANSFER_BYTES,
  }
}

/** Standalone JS for a supervised collector. No requests, site selectors or portal session. */
export function collectorScript(catalog: RetailSnapshot, edition: EditionSnapshot): string {
  const kit = JSON.stringify(collectorKit(catalog, edition)).replace(/</g, '\\u003c')
  return String.raw`/* Braga Saúde - gerador CSV para coleta supervisionada.
Não navega, não resolve desafios e não envia dados ao portal.
Execute no console do Firefox na página do mercado; seu coletor chama BragaColeta.registrar.
Dados ficam no localStorage deste site e desta semana. Baixe os arquivos antes de limpar dados do navegador.
*/
(() => {
  'use strict';
  const kit = ${kit};
  const chave = 'braga_coleta_csv_v1_' + kit.semana_id;
  let mercadoPadrao = kit.mercados.length === 1 ? kit.mercados[0].mercado_id : null;
  function estado() {
    const salvo = localStorage.getItem(chave);
    if (!salvo) return { ofertas: [], imagens: [] };
    let dados;
    try { dados = JSON.parse(salvo) } catch { throw new Error('Coleta local inválida. Preserve o conteúdo antes de usar BragaColeta.limpar().') }
    if (!Array.isArray(dados.ofertas) || !Array.isArray(dados.imagens)) throw new Error('Coleta local inválida.');
    return dados;
  }
  function salvar(dados) { localStorage.setItem(chave, JSON.stringify(dados)); }
  function produto(id) {
    const item = kit.produtos.find(p => p.produto_id === id);
    if (!item) throw new Error('produto_id não pertence ao catálogo ativo deste kit.');
    return item;
  }
  function mercado(id) {
    if (!kit.mercados.some(m => m.mercado_id === id)) throw new Error('Escolha um mercado ativo do kit.');
    return id;
  }
  function endereco(valor, imagem) {
    if (typeof valor !== 'string' || !valor.trim()) throw new Error('Informe a URL observada.');
    const url = new URL(valor, location.href);
    if (!(imagem ? url.protocol === 'https:' : ['http:', 'https:'].includes(url.protocol)) || url.username || url.password || url.href.length > 4000) throw new Error('URL inválida.');
    url.hash = '';
    return url.href;
  }
  function preco(valor) {
    if (typeof valor === 'number' && Number.isFinite(valor) && valor > 0 && valor <= 99999999.99 && Math.abs(valor * 100 - Math.round(valor * 100)) < 0.00001) return valor;
    const texto = String(valor).replace(/\u00a0/g, ' ').replace(/^\s*R\$\s*/, '').trim();
    if (!/^\d+([.,]\d{1,2})?$/.test(texto)) throw new Error('Preço ambíguo: envie 4.29, "4,29" ou "R$ 4,29", sem separador de milhar.');
    const numero = Number(texto.replace(',', '.'));
    if (numero <= 0 || numero > 99999999.99) throw new Error('Preço inválido.');
    return numero;
  }
  function celula(valor) {
    let texto = valor == null ? '' : typeof valor === 'number' ? String(valor).replace('.', ',') : String(valor);
    if (/^[=+\-@\t\r']/.test(texto)) texto = "'" + texto;
    return '"' + texto.replace(/"/g, '""') + '"';
  }
  function csv(colunas, linhas) { return '\uFEFF' + colunas.join(';') + '\r\n' + linhas.map(l => colunas.map(c => celula(l[c])).join(';')).join('\r\n') + (linhas.length ? '\r\n' : ''); }
  // Each file stays within both import limits.
  function lotes(colunas, linhas, prefixo) {
    const arquivos = []; let lote = [];
    function emitir() { if (lote.length) { arquivos.push({ nome: prefixo + '-' + kit.semana_id + '-' + (arquivos.length + 1) + '.csv', conteudo: csv(colunas, lote) }); lote = []; } }
    for (const linha of linhas) {
      if (lote.length && (lote.length >= kit.limite_linhas || new TextEncoder().encode(csv(colunas, lote.concat(linha))).length > kit.limite_bytes)) emitir();
      if (new TextEncoder().encode(csv(colunas, [linha])).length > kit.limite_bytes) throw new Error('Uma linha excede o limite do importador.');
      lote.push(linha);
    }
    emitir(); return arquivos;
  }
  const api = {
    kit,
    mercado(id) { mercadoPadrao = mercado(id); return mercadoPadrao; },
    registrar(dados) {
      if (!dados || typeof dados !== 'object') throw new Error('Informe os dados observados da oferta.');
      const item = produto(dados.produto_id), mercadoId = mercado(dados.mercado_id || mercadoPadrao);
      // Record actual package content, not the search target. No 5 kg/1 kg substitution.
      if (Number(dados.conteudo_embalagem) !== item.conteudo_embalagem || dados.unidade_embalagem !== item.unidade_embalagem) throw new Error('A embalagem observada não corresponde ao produto. Informe conteúdo e unidade reais (ex.: 1000 e g); não substitua 1 kg por 5 kg.');
      const minimo = dados.quantidade_minima === undefined ? 1 : Number(dados.quantidade_minima);
      if (!Number.isInteger(minimo) || minimo < 1 || minimo > 999) throw new Error('Quantidade mínima inválida.');
      if (dados.exige_clube !== undefined && typeof dados.exige_clube !== 'boolean') throw new Error('exige_clube deve ser true ou false.');
      const condicoes = String(dados.condicoes || '');
      if (condicoes.length > 2000) throw new Error('Condições excedem 2000 caracteres.');
      const linha = { versao_modelo: '1', semana_id: kit.semana_id, produto_id: item.produto_id, mercado_id: mercadoId, url_compra: endereco(dados.url_compra, false), preco: preco(dados.preco), pesquisado_em: new Date().toISOString(), confirmado: 'nao', condicoes, quantidade_minima: minimo, exige_clube: dados.exige_clube ? 'sim' : 'nao' };
      const salvo = estado();
      salvo.ofertas = salvo.ofertas.filter(l => !(l.produto_id === linha.produto_id && l.mercado_id === linha.mercado_id)).concat(linha);
      salvar(salvo); return linha;
    },
    imagem(produtoId, url) {
      produto(produtoId);
      const linha = { versao_modelo: '2', produto_id: produtoId, imagem_url: endereco(url, true) };
      const salvo = estado(); salvo.imagens = salvo.imagens.filter(l => l.produto_id !== produtoId).concat(linha);
      salvar(salvo); return linha;
    },
    resumo() { const salvo = estado(); return { semana: kit.semana_id, ofertas: salvo.ofertas.length, imagens: salvo.imagens.length, armazenamento: location.origin }; },
    arquivos() { const salvo = estado(); const imagens = salvo.imagens.map(l => ({ ...l, versao_modelo: '2' })); return lotes(kit.colunas_ofertas, salvo.ofertas, 'ofertas').concat(lotes(kit.colunas_catalogo, imagens, 'imagens-catalogo')); },
    baixar() {
      const arquivos = api.arquivos();
      for (const arquivo of arquivos) {
        const url = URL.createObjectURL(new Blob([arquivo.conteudo], { type: 'text/csv;charset=utf-8' }));
        const link = document.createElement('a'); link.href = url; link.download = arquivo.nome; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      return arquivos.map(a => a.nome);
    },
    limpar() { localStorage.removeItem(chave); }
  };
  window.BragaColeta = api;
  console.info('BragaColeta pronto. Consulte BragaColeta.kit; escolha mercado(id), registre ofertas e use baixar(). Ofertas entram a conferir.');
})();
`
}
