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
      referencia: 'A engenhosidade do Homem de Ferro',
      titulo: 'Construa a própria armadura',
      frase: 'Limites também podem virar projetos.',
      descricao: 'Conhecimento é tecnologia pessoal. Aprenda os fundamentos, experimente, erre e construa ferramentas que ampliem aquilo que você é capaz de fazer.',
      classe: 'engenho',
    },
    {
      numero: '02',
      referencia: 'A disciplina de Michael Jordan',
      titulo: 'Volte para o treino',
      frase: 'O resultado aparece depois das repetições que ninguém viu.',
      descricao: 'Talento sem prática é promessa. A excelência nasce quando aceitamos o erro, corrigimos o movimento e retornamos mais uma vez.',
      classe: 'disciplina',
    },
    {
      numero: '03',
      referencia: 'A sabedoria e a coragem de Gandalf',
      titulo: 'Atravesse o desconhecido',
      frase: 'Não é preciso ver todo o caminho para dar o próximo passo.',
      descricao: 'Alguns problemas parecem maiores do que nós. Paciência, estudo e coragem transformam o desconhecido em território que podemos atravessar.',
      classe: 'sabedoria',
    },
    {
      numero: '04',
      referencia: 'A resistência de Rocky Balboa',
      titulo: 'Levante mais uma vez',
      frase: 'Você pode chegar até onde quiser se estiver disposto a continuar se esforçando. Não se esqueça disso.',
      descricao: 'A vida vai acertar forte e alguns dias terminarão sem vitória. O que define o caminho é aprender com o golpe, recuperar o fôlego e decidir que a história ainda não acabou.',
      classe: 'resistencia',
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
