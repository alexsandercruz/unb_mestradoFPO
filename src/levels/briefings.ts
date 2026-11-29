import { Locale } from '../i18n';

/**
 * Tela de conceito exibida ANTES de cada fase: apresenta o conceito necessário
 * para superar o próximo obstáculo, sem revelar as fases seguintes.
 */
export interface LevelBriefing {
  conceptTitle: string;
  keyIdea: string;
  formula: string;
  paragraphs: string[];
  whatsNew: string;
  tip: string;
}

type Localized<T> = Record<Locale, T>;

export const LEVEL_BRIEFINGS: Record<number, Localized<LevelBriefing>> = {
  1: {
    'pt-BR': {
      conceptTitle: 'O neurônio artificial',
      keyIdea:
        'Um neurônio multiplica a entrada por um peso, soma um limiar (bias) e decide: dispara ou não dispara.',
      formula: 'z = w · x + b   →   a = degrau(z)   (dispara se z > 0)',
      paragraphs: [
        'O robô tem um sensor que mede a distância até a próxima caixa: 0 significa longe, 1 significa colado. Para pular na hora certa, ele precisa de uma regra do tipo "se a caixa estiver perto, pule".',
        'O peso w diz o quanto a entrada importa. O bias b desloca o ponto de disparo: é ele que define o que conta como "perto".',
      ],
      whatsNew:
        'Quatro caixas em sequência. Pular cedo demais faz o robô cair em cima da caixa; não pular faz ele bater de frente.',
      tip: 'Olhe as trajetórias de morte: o ponto onde o robô falha mostra se o limiar está cedo ou tarde demais.',
    },
    en: {
      conceptTitle: 'The artificial neuron',
      keyIdea:
        'A neuron multiplies its input by a weight, adds a threshold (bias), and decides: fire or do not fire.',
      formula: 'z = w · x + b   →   a = step(z)   (fires if z > 0)',
      paragraphs: [
        'The robot has a sensor that measures the distance to the next box: 0 means far, 1 means touching. To jump at the right moment it needs a rule like "if the box is close, jump".',
        'The weight w says how much the input matters. The bias b shifts the firing point: it defines what counts as "close".',
      ],
      whatsNew:
        'Four boxes in a row. Jumping too early lands the robot on top of a box; not jumping makes it crash head-on.',
      tip: 'Watch the death trajectories: where the robot fails tells you whether the threshold is too early or too late.',
    },
  },
  2: {
    'pt-BR': {
      conceptTitle: 'Bias e separação linear',
      keyIdea:
        'Com duas entradas, um neurônio traça uma reta que separa os casos "sim" dos casos "não". O bias move essa reta.',
      formula: 'z = w₁ · x₁ + w₂ · x₂ + b',
      paragraphs: [
        'Agora a porta só abre com a combinação certa de botões acesos, como uma porta lógica E (AND) ou OU (OR).',
        'Com os mesmos pesos, mudar apenas o bias transforma um OU em um E: ele decide quantos botões precisam estar acesos para a soma passar de zero.',
      ],
      whatsNew:
        'Uma porta lógica com 2 botões, testada nos 4 casos (00, 01, 10, 11), com caixas baixas no caminho.',
      tip: 'Pense na tabela-verdade: o caso 00 precisa ficar abaixo de zero e os casos verdadeiros, acima.',
    },
    en: {
      conceptTitle: 'Bias and linear separation',
      keyIdea:
        'With two inputs, a neuron draws a line that separates the "yes" cases from the "no" cases. The bias moves that line.',
      formula: 'z = w₁ · x₁ + w₂ · x₂ + b',
      paragraphs: [
        'Now the door only opens with the right combination of lit buttons, like an AND or an OR logic gate.',
        'With the same weights, changing only the bias turns an OR into an AND: it decides how many buttons must be lit for the sum to cross zero.',
      ],
      whatsNew:
        'A logic gate with 2 buttons, tested on all 4 cases (00, 01, 10, 11), with low boxes along the way.',
      tip: 'Think of the truth table: case 00 must stay below zero and the true cases above it.',
    },
  },
  3: {
    'pt-BR': {
      conceptTitle: 'Camada oculta e ativação não linear',
      keyIdea:
        'Neurônios intermediários (a camada oculta) combinam os sensores em detectores mais úteis. Ativações não lineares (tanh, ReLU, sigmoide) permitem decisões em curva.',
      formula: 'h = tanh(W · x + b)   →   ação = f(V · h + c)',
      paragraphs: [
        'No corredor sinuoso o robô lê três sensores ao mesmo tempo e escolhe entre três ações: andar, virar à esquerda ou virar à direita.',
        'Um neurônio por ação não basta. A camada oculta aprende sinais como "parede muito à esquerda" ou "caminho livre à frente".',
      ],
      whatsNew: 'Um corredor com paredes que serpenteiam. Encostar na parede encerra a tentativa.',
      tip: 'Treine e compare as trajetórias de épocas diferentes: elas mostram a rede aprendendo a fazer a curva.',
    },
    en: {
      conceptTitle: 'Hidden layer and non-linear activation',
      keyIdea:
        'Intermediate neurons (the hidden layer) combine sensors into more useful detectors. Non-linear activations (tanh, ReLU, sigmoid) allow curved decisions.',
      formula: 'h = tanh(W · x + b)   →   action = f(V · h + c)',
      paragraphs: [
        'In the winding corridor the robot reads three sensors at once and chooses between three actions: walk, turn left or turn right.',
        'One neuron per action is not enough. The hidden layer learns signals like "wall too close on the left" or "clear path ahead".',
      ],
      whatsNew: 'A corridor with winding walls. Touching a wall ends the attempt.',
      tip: 'Train and compare trajectories from different epochs: they show the network learning to take the curve.',
    },
  },
  4: {
    'pt-BR': {
      conceptTitle: 'O XOR e a retropropagação',
      keyIdea:
        'Alguns problemas não podem ser separados por uma única reta. O XOR ("exatamente um") exige uma camada oculta e um jeito de treinar os pesos dela: a retropropagação (backpropagation).',
      formula: 'w ← w − η · ∂erro/∂w',
      paragraphs: [
        'A porta agora abre apenas quando exatamente um botão está aceso. Tente traçar uma reta que separe 01 e 10 de 00 e 11: é impossível.',
        'Com dois neurônios ocultos, um detecta "pelo menos um aceso" (OU) e o outro "os dois acesos" (E); a saída combina "OU e não E". A retropropagação distribui o erro da saída para ajustar os pesos de todas as camadas.',
      ],
      whatsNew: 'Uma porta XOR. Ajustar à mão fica difícil: é hora de confiar no treino.',
      tip: 'Se a perda empacar, mude a inicialização de pesos: neurônios ocultos idênticos aprendem a mesma coisa.',
    },
    en: {
      conceptTitle: 'XOR and backpropagation',
      keyIdea:
        'Some problems cannot be separated by a single line. XOR ("exactly one") needs a hidden layer and a way to train its weights: backpropagation.',
      formula: 'w ← w − η · ∂error/∂w',
      paragraphs: [
        'The door now opens only when exactly one button is lit. Try drawing a line that separates 01 and 10 from 00 and 11: it is impossible.',
        'With two hidden neurons, one detects "at least one lit" (OR) and the other "both lit" (AND); the output combines "OR and not AND". Backpropagation spreads the output error to adjust the weights of every layer.',
      ],
      whatsNew: 'An XOR door. Hand-tuning gets hard: time to trust training.',
      tip: 'If the loss gets stuck, change the weight initialization: identical hidden neurons learn the same thing.',
    },
  },
  5: {
    'pt-BR': {
      conceptTitle: 'Aprendizado por reforço',
      keyIdea:
        'Em vez de exemplos com a resposta certa, o agente recebe recompensas (+) e penalidades (−) e aprende uma política que maximiza a recompensa acumulada.',
      formula: 'G = Σ recompensas   (+1 por passo seguro, +100 no alvo, −15 na colisão)',
      paragraphs: [
        'No labirinto ninguém diz qual é a ação correta em cada ponto, apenas se o resultado foi bom ou ruim.',
        'Cada tentativa fracassada é informação: a trajetória de morte mostra onde a política atual falha e o que precisa mudar.',
      ],
      whatsNew:
        'Um labirinto em zigue-zague com 5 barreiras e um sensor novo: o ângulo até o alvo.',
      tip: 'Acompanhe a curva de recompensa e as trajetórias por época: a política vai chegando cada vez mais longe.',
    },
    en: {
      conceptTitle: 'Reinforcement learning',
      keyIdea:
        'Instead of examples with the right answer, the agent receives rewards (+) and penalties (−) and learns a policy that maximizes cumulative reward.',
      formula: 'G = Σ rewards   (+1 per safe step, +100 at the goal, −15 on collision)',
      paragraphs: [
        'In the maze nobody says which action is right at each point, only whether the result was good or bad.',
        'Every failed attempt is information: the death trajectory shows where the current policy fails and what needs to change.',
      ],
      whatsNew: 'A zig-zag maze with 5 barriers and a new sensor: the angle to the goal.',
      tip: 'Follow the reward curve and the per-epoch trajectories: the policy gets further each time.',
    },
  },
};

export function getLevelBriefing(levelNumber: number, locale: Locale): LevelBriefing {
  const entry = LEVEL_BRIEFINGS[levelNumber] ?? LEVEL_BRIEFINGS[1];
  return entry[locale] ?? entry['pt-BR'];
}
