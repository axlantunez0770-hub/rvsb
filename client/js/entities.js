/**
 * entities.js
 * Definición orientada a objetos de Unidades, Jugadores y Cartas.
 */

// Definición de las cartas básicas del mazo
export const BASIC_CARDS = [
  { id: 'shield_1', name: 'Escudo', type: 'def', icon: '🛡️', value: 1, desc: 'Bloquea hasta 1 de daño.' },
  { id: 'shield_2', name: 'Escudo', type: 'def', icon: '🛡️', value: 1, desc: 'Bloquea hasta 1 de daño.' },
  { id: 'dmg_base', name: 'Daño Base', type: 'atk', icon: '⚔️', value: 1, desc: 'Inflige 1 de daño.' },
  { id: 'dmg_sev_1', name: 'Daño Severo', type: 'atk', icon: '💥', value: 2, desc: 'Inflige 2 de daño.' },
  { id: 'dmg_sev_2', name: 'Daño Severo', type: 'atk', icon: '💥', value: 2, desc: 'Inflige 2 de daño.' },
  { id: 'dmg_crit', name: 'Daño Crítico', type: 'atk', icon: '🔥', value: 3, desc: 'Inflige 3 de daño.' },
  { id: 'dome', name: 'Domo', type: 'def', icon: '🔮', value: 99, desc: 'Bloquea todo daño de este turno.' },
  { id: 'mirror', name: 'Espejo', type: 'def', icon: '🪞', value: 0, desc: 'Refleja el daño recibido de vuelta al atacante.' }
];

// Configuración de las unidades (personajes)
export const UNIT_TEMPLATES = {
  miner: {
    id: 'miner',
    name: 'Minero',
    icon: '⛏️',
    cost: 1,
    maxHp: 2,
    specialCard: {
      id: 'spec_miner',
      name: 'Piqueta',
      type: 'atk',
      icon: '⛏️',
      value: 2,
      desc: 'Daño: 2. Si golpea con éxito, genera +3 de oro.',
      effect: (state, isAttacker) => {
        // Lógica de efecto especial
        state.log.push(`¡Efecto Minero! Si impacta con éxito, ganará oro.`);
        state.pendingGoldReward = { player: isAttacker ? 'attacker' : 'defender', amount: 3 };
      }
    }
  },
  warrior: {
    id: 'warrior',
    name: 'Guerrero',
    icon: '⚔️',
    cost: 2,
    maxHp: 3,
    specialCard: {
      id: 'spec_warrior',
      name: 'Corte Preciso',
      type: 'atk',
      icon: '⚔️',
      value: 2,
      desc: 'Daño: 2. Ignora los Escudos comunes (no Domo/Espejo).',
      effect: (state, isAttacker) => {
        state.log.push(`¡Efecto Guerrero! Ignora escudos básicos.`);
        state.ignoreBasicShields = true;
      }
    }
  },
  archer: {
    id: 'archer',
    name: 'Arquero',
    icon: '🏹',
    cost: 3,
    maxHp: 2,
    specialCard: {
      id: 'spec_archer',
      name: 'Fuego Cruzado',
      type: 'atk',
      icon: '🏹',
      value: 1,
      desc: 'Daño: 1. Si el oponente ataca, le hace 2 de daño primero.',
      effect: (state, isAttacker) => {
        const oppCard = isAttacker ? state.defenderCard : state.attackerCard;
        if (oppCard && oppCard.type === 'atk') {
          state.log.push(`¡Fuego Cruzado! Intercepta el ataque enemigo infligiendo 2 de daño previo.`);
          if (isAttacker) {
            state.defenderHpInstantDamage = (state.defenderHpInstantDamage || 0) + 2;
          } else {
            state.attackerHpInstantDamage = (state.attackerHpInstantDamage || 0) + 2;
          }
        }
      }
    }
  },
  spartan: {
    id: 'spartan',
    name: 'Espartano',
    icon: '🪖',
    cost: 5,
    maxHp: 4,
    specialCard: {
      id: 'spec_spartan',
      name: 'Escudo Espartano',
      type: 'def',
      icon: '🛡️',
      value: 99,
      desc: 'Domo. Si bloquea un ataque de valor >= 2, inflige 1 daño de castigo.',
      effect: (state, isAttacker) => {
        state.log.push(`¡Escudo Espartano activado!`);
        state.spartanBlockEffect = { player: isAttacker ? 'attacker' : 'defender' };
      }
    }
  },
  mage: {
    id: 'mage',
    name: 'Mago',
    icon: '🧙',
    cost: 7,
    maxHp: 2,
    specialCard: {
      id: 'spec_mage',
      name: 'Invocación',
      type: 'spec',
      icon: '✨',
      value: 1,
      desc: 'Domo. Invoca un Espíritu de Fuego al tablero si sobrevive al asedio.',
      effect: (state, isAttacker) => {
        state.log.push(`¡El Mago prepara una invocación al final del asalto!`);
        state.mageSummon = isAttacker ? 'attacker' : 'defender';
        // Actúa como domo en el combate
        state.mageDomoActive = true;
      }
    }
  },
  wolf: {
    id: 'wolf',
    name: 'Lobo',
    icon: '🐺',
    cost: 8,
    maxHp: 3,
    specialCard: {
      id: 'spec_wolf',
      name: 'Mordida Veloz',
      type: 'atk',
      icon: '🐺',
      value: 1,
      desc: 'Daño: 1. Si el oponente defiende, cancela su carta especial.',
      effect: (state, isAttacker) => {
        const oppCard = isAttacker ? state.defenderCard : state.attackerCard;
        if (oppCard && oppCard.type === 'def' && oppCard.id.startsWith('spec_')) {
          state.log.push(`¡Mordida Veloz! Cancela la carta especial de defensa del rival.`);
          state.cancelOpponentSpecial = true;
        }
      }
    }
  },
  priest: {
    id: 'priest',
    name: 'Sacerdote',
    icon: '🌟',
    cost: 10,
    maxHp: 3,
    specialCard: {
      id: 'spec_priest',
      name: 'Milagro Celestial',
      type: 'def',
      icon: '🌟',
      value: 99,
      desc: 'Domo. Cura 1 corazón a su Estatua si bloquea con éxito.',
      effect: (state, isAttacker) => {
        state.log.push(`¡Milagro Celestial preparado!`);
        state.priestHeal = isAttacker ? 'attacker' : 'defender';
      }
    }
  },
  necromancer: {
    id: 'necromancer',
    name: 'Nigromante',
    icon: '💀',
    cost: 12,
    maxHp: 3,
    specialCard: {
      id: 'spec_necromancer',
      name: 'Cosecha de Almas',
      type: 'atk',
      icon: '💀',
      value: 2,
      desc: 'Daño: 2. Si la unidad enemiga muere en este asedio, revive a un aliado en la base.',
      effect: (state, isAttacker) => {
        state.log.push(`¡Cosecha de Almas lista! Si el oponente muere, resucitará un aliado.`);
        state.necroRevive = isAttacker ? 'attacker' : 'defender';
      }
    }
  },
  spirit: {
    id: 'spirit',
    name: 'Espíritu',
    icon: '🔥',
    cost: 99, // Invocado, no comprable
    maxHp: 1,
    specialCard: {
      id: 'spec_spirit',
      name: 'Explosión Ígnea',
      type: 'atk',
      icon: '🔥',
      value: 2,
      desc: 'Daño: 2. Se autodestruye al usarse e inflige 1 daño directo a la Estatua ignorando defensas.',
      effect: (state, isAttacker) => {
        state.log.push(`¡El Espíritu explota en llamas!`);
        state.spiritExplosion = isAttacker ? 'attacker' : 'defender';
      }
    }
  }
};

// Clase para representar a una Unidad en el tablero
export class Unit {
  constructor(type, owner, position, id) {
    const template = UNIT_TEMPLATES[type];
    this.id = id;
    this.type = type;
    this.name = template.name;
    this.icon = template.icon;
    this.cost = template.cost;
    this.maxHp = template.maxHp;
    this.hp = template.maxHp;
    this.owner = owner; // 'red' o 'blue'
    this.position = position; // Casilla del 1 al 87
    this.upgrades = []; // Máximo 2: 'atk' o 'def'
    this.hasGold = false; // Indica si lleva oro para depositar en base
  }

  addUpgrade(type) {
    if (this.upgrades.length < 2) {
      this.upgrades.push(type);
      return true;
    }
    return false;
  }

  getDamageBonus() {
    return this.upgrades.filter(u => u === 'atk').length;
  }

  getShieldBonus() {
    return this.upgrades.filter(u => u === 'def').length;
  }
}

// Clase para representar al Jugador
export class Player {
  constructor(team) {
    this.team = team; // 'red' o 'blue'
    this.gold = 0;
    this.statueHp = 6;
  }
}
