import type { TipoDiscursiva } from '../services/planejamento.service';
import { calcularPercentualDesempenho } from './desempenho';

const ROTULOS_TIPO_DISCURSIVA: Record<TipoDiscursiva, string> = {
  REDACAO: 'Redação',
  ESTUDO_DE_CASO: 'Estudo de caso',
  QUESTAO_ABERTA: 'Questão aberta',
  PECA_PRATICA: 'Peça prática',
  OUTRO: 'Outro',
};

export function rotuloTipoDiscursiva(tipo?: TipoDiscursiva | null): string {
  return tipo ? ROTULOS_TIPO_DISCURSIVA[tipo] : 'Discursiva';
}

export function percentualAproveitamento(feitas = 0, acertadas = 0): number {
  return calcularPercentualDesempenho(feitas, acertadas);
}

export function formatarAproveitamento(feitas = 0, acertadas = 0): string {
  return feitas ? `${percentualAproveitamento(feitas, acertadas)}%` : '0%';
}
