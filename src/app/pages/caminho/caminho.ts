import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';

type StatusCaminho = 'Feito' | 'Fazendo' | 'A fazer';

interface MarcoCaminho {
  nome: string;
  status: StatusCaminho;
}

interface AreaCaminho {
  nome: string;
  descricao: string;
  marcos: MarcoCaminho[];
}

interface PrincipioVida {
  icone: string;
  titulo: string;
  descricao: string;
  temas: string[];
}

interface Capacidade {
  titulo: string;
  descricao: string;
}

interface GrupoCapacidades {
  letra: string;
  titulo: string;
  icone: string;
  capacidades: Capacidade[];
}

@Component({
  selector: 'app-caminho',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './caminho.html',
  styleUrl: './caminho.css'
})
export class CaminhoComponent {
  principios: PrincipioVida[] = [
    {
      icone: '💼',
      titulo: 'Financeiro e profissional',
      descricao: 'Construir uma carreira sólida, conquistar estabilidade financeira, formar patrimônio e alcançar liberdade para realizar escolhas.',
      temas: ['Carreira profissional', 'Concursos públicos', 'Planejamento financeiro', 'Investimentos', 'Patrimônio e independência financeira'],
    },
    {
      icone: '🧠',
      titulo: 'Desenvolvimento intelectual',
      descricao: 'Cultivar o conhecimento ao longo da vida, aprofundar fundamentos e manter a curiosidade científica.',
      temas: ['Matemática', 'Ciência da Computação', 'Engenharia de Software', 'Inteligência Artificial', 'Pesquisa científica', 'Mestrado e doutorado', 'Leitura e formação contínua'],
    },
    {
      icone: '🎨',
      titulo: 'Cultura, criatividade e hobbies',
      descricao: 'Desenvolver uma vida culturalmente rica, criativa e diversificada, sem transformar todos os interesses em obrigações.',
      temas: ['Idiomas, especialmente Francês', 'Música e teclado', 'Culinária', 'Automóveis', 'Eletrônica', 'Tecnologia experimental', 'Habilidades práticas'],
    },
    {
      icone: '🌿',
      titulo: 'Saúde e equilíbrio pessoal',
      descricao: 'Preservar a saúde física e mental, mantendo hábitos que sustentem uma vida saudável.',
      temas: ['Atividade física', 'Alimentação adequada', 'Sono e descanso', 'Saúde mental', 'Qualidade de vida', 'Equilíbrio entre trabalho, estudos e lazer'],
    },
  ];

  gruposCapacidades: GrupoCapacidades[] = [
    {
      letra: 'A',
      titulo: 'Cognitivas e intelectuais',
      icone: '◇',
      capacidades: [
        { titulo: 'Leitura profunda e focada', descricao: 'Ler textos extensos, compreender argumentos e refletir sem distrações constantes.' },
        { titulo: 'Atenção e concentração', descricao: 'Sustentar o foco em atividades intelectualmente exigentes.' },
        { titulo: 'Pensamento crítico', descricao: 'Questionar afirmações, avaliar evidências e construir conclusões próprias.' },
        { titulo: 'Aprendizagem contínua e integrada', descricao: 'Relacionar áreas, formular perguntas, investigar respostas e revisitar conceitos.' },
        { titulo: 'Memória e recuperação ativa', descricao: 'Exercitar a recordação e a consolidação do conhecimento.' },
      ],
    },
    {
      letra: 'B',
      titulo: 'Comportamentais e emocionais',
      icone: '○',
      capacidades: [
        { titulo: 'Resiliência', descricao: 'Continuar diante das dificuldades, frustrações e resultados demorados.' },
        { titulo: 'Perseverança', descricao: 'Sustentar esforços durante períodos prolongados.' },
        { titulo: 'Paciência', descricao: 'Respeitar o tempo necessário para aprender e conquistar objetivos.' },
        { titulo: 'Disciplina flexível', descricao: 'Manter compromissos sem desenvolver rigidez excessiva.' },
        { titulo: 'Adaptabilidade', descricao: 'Ajustar estratégias diante de mudanças.' },
      ],
    },
    {
      letra: 'C',
      titulo: 'Práticas e criativas',
      icone: '✦',
      capacidades: [
        { titulo: 'Escrita e expressão de ideias', descricao: 'Preservar o hábito de escrever e organizar pensamentos.' },
        { titulo: 'Habilidades manuais', descricao: 'Construir, consertar e experimentar por meio de atividades práticas.' },
        { titulo: 'Criatividade', descricao: 'Desenvolver soluções, ideias e projetos próprios.' },
        { titulo: 'Autonomia prática', descricao: 'Adquirir conhecimentos para resolver problemas cotidianos.' },
        { titulo: 'Experimentação', descricao: 'Aprender por meio da prática, observação e testes.' },
      ],
    },
    {
      letra: 'D',
      titulo: 'Humanas e sociais',
      icone: '♡',
      capacidades: [
        { titulo: 'Comunicação', descricao: 'Expressar ideias com clareza.' },
        { titulo: 'Escuta ativa', descricao: 'Compreender outras pessoas com atenção.' },
        { titulo: 'Empatia', descricao: 'Considerar diferentes perspectivas.' },
        { titulo: 'Humildade intelectual', descricao: 'Reconhecer limitações e permanecer aberto a novos conhecimentos.' },
      ],
    },
    {
      letra: 'E',
      titulo: 'Autorregulação',
      icone: '∿',
      capacidades: [
        { titulo: 'Autoconhecimento', descricao: 'Compreender os próprios interesses, comportamentos e limites.' },
        { titulo: 'Equilíbrio emocional', descricao: 'Desenvolver formas saudáveis de lidar com dificuldades.' },
        { titulo: 'Gestão da atenção', descricao: 'Escolher conscientemente onde investir energia mental.' },
        { titulo: 'Capacidade de descansar', descricao: 'Preservar períodos de lazer e recuperação.' },
      ],
    },
  ];

  areas: AreaCaminho[] = [
    {
      nome: 'Graduação / Pesquisa',
      descricao: 'Formação acadêmica, produção e aprofundamento científico.',
      marcos: [
        { nome: 'Engenharia elétrica', status: 'Feito' },
        { nome: 'Computação', status: 'Feito' },
        { nome: 'Análise de sistemas', status: 'Feito' },
        { nome: 'Técnico em informática', status: 'Feito' },
        { nome: 'Pós-graduação', status: 'A fazer' },
        { nome: 'Mestrado', status: 'A fazer' },
        { nome: 'Base - Computação (POSCOMP) e Matemática', status: 'A fazer' },
        { nome: 'Artigos para congresso', status: 'Fazendo' }
      ]
    },
    {
      nome: 'Concursos',
      descricao: 'Construção da base e preparação para os próximos níveis.',
      marcos: [
        { nome: 'Bombeiro', status: 'Feito' },
        { nome: 'Detran/AP', status: 'Feito' },
        { nome: 'Concurso técnico tribunal TRT 1', status: 'Feito' },
        { nome: 'Concurso Tribunal do Estado do Amapá', status: 'Feito' },
        { nome: 'Estudo para concurso de alto nível (Bacen, CGU)', status: 'Fazendo' },
        { nome: 'Receita Federal ou TCU', status: 'A fazer' }
      ]
    },
    {
      nome: 'Línguas',
      descricao: 'Idiomas que ampliam possibilidades acadêmicas e profissionais.',
      marcos: [
        { nome: 'Inglês', status: 'Feito' },
        { nome: 'Espanhol', status: 'Feito' },
        { nome: 'Francês', status: 'Fazendo' },
        { nome: 'Alemão', status: 'A fazer' }
      ]
    },
    {
      nome: 'Habilidades em tecnologia',
      descricao: 'Competências técnicas para apoiar os projetos e a carreira.',
      marcos: [
        { nome: 'Linguagem Java', status: 'Fazendo' },
        { nome: 'Linguagem JavaScript', status: 'Fazendo' },
        { nome: 'Fundamentos de desenvolvimento web e algoritmos', status: 'Fazendo' },
        { nome: 'Banco de dados', status: 'Fazendo' },
        { nome: 'Engenharia de software', status: 'A fazer' },
        { nome: 'Arquitetura de software', status: 'A fazer' },
        { nome: 'CI/CD e Infraestrutura', status: 'A fazer' },
        { nome: 'Inteligência Artificial na prática', status: 'A fazer' }
      ]
    },
    {
      nome: 'Outras metas',
      descricao: 'Objetivos pessoais e profissionais para o futuro.',
      marcos: [
        {
          nome: 'Desenvolver uma aplicação ou empresa voltada ao desenvolvimento de sistemas para ganhar uma boa grana',
          status: 'A fazer'
        }
      ]
    }
  ];

  todosOsMarcos(): MarcoCaminho[] {
    return this.areas.flatMap(area => area.marcos);
  }

  totalMarcos(): number {
    return this.todosOsMarcos().length;
  }

  totalPorStatus(status: StatusCaminho): number {
    return this.todosOsMarcos().filter(marco => marco.status === status).length;
  }
}
