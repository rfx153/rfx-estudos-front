export interface GrupoVisualizacao {
  nome: string;
  assuntos: AssuntoVisualizacao[];
}

export interface AssuntoVisualizacao {
  id: number;
  nome: string;
  peso?: number | null;
  dificuldade?: number | null;
  materiaPlanejamentoId: number;
  grupoId: number;
  itemId: number;
  ordem?: number | null;
  etapas: EtapaVisualizacao[];
  questoesFeitas: number;
  questoesAcertadas: number;
  ultimasQuestoesFeitas?: number;
  ultimasQuestoesAcertadas?: number;
}

export interface UltimoAproveitamento {
  questoesFeitas: number;
  questoesAcertadas: number;
  dataHora: string;
}

export interface EtapaVisualizacao {
  id?: number;
  tipoRegistroId: number;
  nome: string;
  ordem?: number | null;
  iniciada: boolean;
  concluida: boolean;
  dataConcluida?: string | null;
}

export type StatusEtapa = 'NAO_INICIADO' | 'EM_ANDAMENTO' | 'CONCLUIDO';

export interface MateriaVisualizacao {
  id: number;
  materiaId: number;
  nome: string;
  peso?: number | null;
  dificuldade?: number | null;
  grupoMateriaId?: number | null;
  ordem?: number | null;
  grupos: GrupoVisualizacao[];
  aberta: boolean;
}

export interface BlocoMateriaVisualizacao {
  id: number;
  nome: string;
  peso?: number | null;
  dificuldade?: number | null;
  ordem?: number | null;
  materias: MateriaVisualizacao[];
  aberto: boolean;
}

export interface ItemPrincipalVisualizacao {
  tipo: 'bloco' | 'materia';
  ordem?: number | null;
  bloco?: BlocoMateriaVisualizacao;
  materia?: MateriaVisualizacao;
}
