import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

interface ArquetipoManifesto {
  numero: string;
  referencia: string;
  titulo: string;
  frase: string;
  descricao: string;
  classe: string;
  imagem?: string;
  imagemAlt?: string;
}

interface PilarConhecimento {
  simbolo: string;
  titulo: string;
  descricao: string;
}

@Component({
  selector: 'app-manifesto',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './manifesto.html',
  styleUrl: './manifesto.css',
})
export class ManifestoComponent {
  readonly arquetipos: ArquetipoManifesto[] = [
    {
      numero: '01',
      referencia: 'A ousadia e a engenhosidade do Homem de Ferro',
      titulo: 'Construa a própria armadura',
      frase: 'Pense grande, desafie as regras e construa o impossível.',
      descricao: 'Como Tony Stark, cultivamos a ousadia de desafiar convenções, a ambição de criar algo extraordinário e a confiança de colocar nossas ideias no centro da ação. Seu desprezo pelas regras e seu egocentrismo lembram a força de pensar por conta própria e assumir a autoria dos próprios projetos. Aprenda os fundamentos, experimente e transforme limites em invenções.',
      classe: 'engenho',
      imagem: '/imagens/iron%20man.png',
      imagemAlt: 'Tony Stark com a luva do Homem de Ferro',
    },
    {
      numero: '02',
      referencia: 'A disciplina e o trabalho duro de Michael Jordan',
      titulo: 'Volte para o treino',
      frase: 'O resultado aparece depois das repetições que ninguém viu.',
      descricao: 'Talento precisa de trabalho duro. A disciplina nos leva a praticar com atenção, aprender com os erros e voltar ao treino mesmo quando o progresso é lento. A excelência se constrói um esforço de cada vez.',
      classe: 'disciplina',
      imagem: '/imagens/jordan.png',
      imagemAlt: 'Michael Jordan com a camisa do Chicago Bulls',
    },
    {
      numero: '03',
      referencia: 'A sabedoria e a coragem de Gandalf',
      titulo: 'Atravesse o desconhecido',
      frase: 'Não é preciso ver todo o caminho para dar o próximo passo.',
      descricao: 'A sabedoria começa ao reconhecer o que ainda não sabemos. Como Gandalf, cultivamos paciência para ouvir, humildade para aprender e coragem para agir com discernimento, mesmo quando o caminho é incerto.',
      classe: 'sabedoria',
      imagem: '/imagens/gandalf.png',
      imagemAlt: 'Gandalf com seu cajado',
    },
    {
      numero: '04',
      referencia: 'A perseverança do lutador Rocky Balboa',
      titulo: 'Levante mais uma vez',
      frase: 'Você pode chegar até onde quiser se estiver disposto a continuar se esforçando. Não se esqueça disso.',
      descricao: 'Como Rocky, enfrentamos desafios com perseverança: treinamos, aprendemos com as derrotas e encontramos forças para recomeçar. Cada queda pode ensinar algo; cada retorno ao caminho é uma vitória construída com coragem e esforço.',
      classe: 'resistencia',
      imagem: '/imagens/rocky.png',
      imagemAlt: 'Rocky Balboa durante uma corrida de treino',
    },
    {
      numero: '05',
      referencia: 'A coragem de Jiraiya, o Incrível Ninja',
      titulo: 'Treine com honra e propósito',
      frase: 'A força ganha sentido quando protege aquilo que importa.',
      descricao: 'Como Jiraiya, enfrentamos desafios com disciplina, coragem e respeito por quem caminha ao nosso lado. Treinamos para evoluir, protegemos quem precisa e seguimos em frente mesmo diante das dificuldades.',
      classe: 'jiraiya',
      imagem: '/imagens/jiraya.png',
      imagemAlt: 'Jiraiya com sua armadura ninja',
    },
    {
      numero: '06',
      referencia: 'A sabedoria da oração do terço',
      titulo: 'Encontre silêncio e direção',
      frase: 'A pausa também pode fortalecer o caminho.',
      descricao: 'A oração do terço inspira recolhimento, contemplação e confiança. Em meio às dificuldades, cultivar momentos de silêncio e fé ajuda a renovar o ânimo e a agir com serenidade.',
      classe: 'terco',
    },
    {
      numero: '07',
      referencia: 'A coragem e a fé de São Jorge',
      titulo: 'Enfrente seus desafios com fé',
      frase: 'Coragem é seguir com fé diante das batalhas do caminho.',
      descricao: 'A história de São Jorge inspira firmeza diante das adversidades e fidelidade às próprias convicções. Enfrentamos nossos desafios com coragem, esperança e disposição para defender aquilo que é justo.',
      classe: 'sao-jorge',
    },
  ];

  readonly pilares: PilarConhecimento[] = [
    {
      simbolo: '∑',
      titulo: 'Matemática para compreender',
      descricao: 'Reconhecer padrões, demonstrar ideias e encontrar ordem onde antes parecia existir apenas confusão.',
    },
    {
      simbolo: '{ }',
      titulo: 'Computação para construir',
      descricao: 'Transformar lógica em sistemas, automatizar possibilidades e dar forma concreta ao pensamento.',
    },
    {
      simbolo: '↗',
      titulo: 'Estudo para transformar',
      descricao: 'Unir compreensão e prática até que novas capacidades se tornem parte de quem somos.',
    },
  ];

  readonly codigoRfx = [
    'Escolha o difícil quando o difícil fizer você crescer.',
    'Compare-se com quem você era, não com o palco dos outros.',
    'Não esconda o erro: investigue-o.',
    'Proteja sua atenção como protege aquilo que ama.',
    'Descanse sem abandonar o caminho.',
    'Aprenda até conseguir explicar, aplicar e reconstruir.',
  ];
}
