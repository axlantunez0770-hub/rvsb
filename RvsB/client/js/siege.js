/**
 * siege.js - Administrador del Minijuego de Cartas (Asedio)
 */

import { BASIC_CARDS, UNIT_TEMPLATES } from './entities.js';
import { audio } from './audio.js';
import { SiegeAI } from './ai.js';

export class SiegeGame {
  constructor(game) {
    this.game = game;
    this.overlay = document.getElementById('siege-overlay');
    this.logPanel = document.getElementById('siege-combat-log');
    
    this.attackerUnit = null;
    this.defenderTeam = null; // 'red' o 'blue'
    
    this.attackerHp = 0;
    this.attackerMaxHp = 0;
    this.attackerPenaltyDamage = 0; // Daño acumulado en este asedio
    this.defenderHearts = 0;
    
    this.attackerHand = [];
    this.defenderHand = [];
    
    this.attackerDiscards = [];
    this.defenderDiscards = [];
    
    this.selectedAttackerCard = null;
    this.selectedDefenderCard = null;
    
    this.isResolving = false;
    
    // AI para modo un jugador
    this.ai = new SiegeAI('normal');
  }

  // Inicializa e inicia un asalto de asedio
  startSiege(attackerUnit, defenderTeam) {
    this.attackerUnit = attackerUnit;
    this.defenderTeam = defenderTeam;
    
    this.attackerHp = attackerUnit.hp;
    this.attackerMaxHp = attackerUnit.maxHp;
    this.attackerPenaltyDamage = 0;
    
    const defenderPlayer = this.game.players[defenderTeam];
    this.defenderHearts = defenderPlayer.statueHp;
    
    // Configurar manos de cartas
    this.attackerHand = this.generateDeck(attackerUnit.type);
    this.defenderHand = this.generateDeck(defenderTeam === 'red' ? 'statue_red' : 'statue_blue');
    
    this.attackerDiscards = [];
    this.defenderDiscards = [];
    this.selectedAttackerCard = null;
    this.selectedDefenderCard = null;
    
    this.isResolving = false;
    this.logPanel.innerHTML = '';
    
    // Actualizar visualización en el HUD de Asedio
    document.getElementById('siege-attacker-name').textContent = `${attackerUnit.name} (Atacante)`;
    document.getElementById('siege-attacker-hp').textContent = `Vida: ${this.attackerHp}/${this.attackerMaxHp}`;
    
    document.getElementById('siege-defender-name').textContent = `Estatua ${defenderTeam === 'red' ? 'Roja' : 'Azul'} (Defensor)`;
    document.getElementById('siege-defender-hp').textContent = `Corazones: ${this.defenderHearts}/6`;
    
    this.updateDiscardsUI();
    this.clearArenaSlots();
    
    // Mostrar overlay
    this.overlay.classList.remove('hidden');
    
    // Agregar log inicial
    this.addLogEntry(`⚔️ ¡El ${attackerUnit.name} inicia un asedio contra la Estatua ${defenderTeam === 'red' ? 'Roja' : 'Azul'}!`, 'system');
    
    // Actualizar dificultad de la IA si corresponde
    if (this.game.gameMode === 'vs_ai') {
      const selectedDiff = document.querySelector('input[name="difficulty"]:checked')?.value || 'normal';
      this.ai.difficulty = selectedDiff;
    }
    
    this.renderHand();
  }

  // Genera un mazo de 9 cartas (8 básicas + 1 especial)
  generateDeck(type) {
    const deck = BASIC_CARDS.map(c => ({ ...c })); // Clonar
    
    let specCard = null;
    if (type === 'statue_red') {
      specCard = {
        id: 'spec_statue_red',
        name: 'Defensa Real',
        type: 'def',
        icon: '🏰',
        value: 99,
        desc: 'Domo. Si bloquea un ataque severo (>=2), inflige 1 daño de castigo al atacante.',
        effect: (state, isAttacker) => {
          state.log.push('¡Efecto Estatua Roja! Domo activado y contraataque preparado.');
          state.statueBlockEffect = { player: isAttacker ? 'attacker' : 'defender' };
        }
      };
    } else if (type === 'statue_blue') {
      specCard = {
        id: 'spec_statue_blue',
        name: 'Escudo de Cristal',
        type: 'def',
        icon: '💎',
        value: 0,
        desc: 'Espejo. Si bloquea con éxito, devuelve el daño y añade 1 de castigo adicional.',
        effect: (state, isAttacker) => {
          state.log.push('¡Efecto Estatua Azul! Espejo de cristal activado.');
          state.crystalMirrorEffect = { player: isAttacker ? 'attacker' : 'defender' };
        }
      };
    } else {
      // Unidad normal
      const template = UNIT_TEMPLATES[type];
      if (template && template.specialCard) {
        specCard = { ...template.specialCard };
      }
    }
    
    if (specCard) {
      deck.push(specCard);
    }
    
    return deck;
  }

  // Agrega una entrada en el log de combate
  addLogEntry(text, type = '') {
    const div = document.createElement('div');
    div.textContent = text;
    if (type) div.className = `log-${type}`;
    this.logPanel.appendChild(div);
    this.logPanel.scrollTop = this.logPanel.scrollHeight;
  }

  // Dibuja las cartas de la mano en el contenedor HTML
  renderHand() {
    const handContainer = document.getElementById('siege-hand');
    handContainer.innerHTML = '';
    
    // Determinar qué mano debemos mostrar (el jugador activo o el defensor en local)
    let activeHand = [];
    let titleText = '';
    let isAIPlaying = false;
    
    const activeUnitTeam = this.attackerUnit.owner;
    
    if (this.game.gameMode === 'local') {
      // En modo local, los turnos se alternan para seleccionar la carta
      if (!this.selectedAttackerCard) {
        activeHand = this.attackerHand;
        titleText = `Turno de ATACANTE (${activeUnitTeam.toUpperCase()}) - Elige Carta`;
      } else if (!this.selectedDefenderCard) {
        activeHand = this.defenderHand;
        titleText = `Turno de DEFENSOR (${this.defenderTeam.toUpperCase()}) - Elige Carta`;
      }
    } else if (this.game.gameMode === 'vs_ai') {
      // El jugador controla sus cartas de unidad o estatua
      if (activeUnitTeam === 'red') {
        // Humano es Atacante
        activeHand = this.attackerHand;
        titleText = 'Tu Mano de Cartas (Atacante)';
        isAIPlaying = !!this.selectedAttackerCard;
      } else {
        // Humano es Defensor (IA ataca)
        activeHand = this.defenderHand;
        titleText = 'Tu Mano de Cartas (Defensor)';
        isAIPlaying = !!this.selectedDefenderCard;
      }
    } else if (this.game.gameMode === 'online') {
      // En modo online, depende de cuál es nuestro equipo asignado
      const myTeam = this.game.connection.myTeam;
      if (myTeam === activeUnitTeam) {
        activeHand = this.attackerHand;
        titleText = 'Tu Mano de Cartas (Atacante)';
      } else {
        activeHand = this.defenderHand;
        titleText = 'Tu Mano de Cartas (Defensor)';
      }
    }
    
    document.getElementById('siege-hand-title').textContent = titleText;
    
    // Si la IA está procesando, mostrar texto de espera
    if (isAIPlaying && !this.isResolving) {
      document.getElementById('siege-waiting').classList.remove('hidden');
      handContainer.innerHTML = `<p class="siege-waiting-msg">La IA está decidiendo su carta...</p>`;
      
      // La IA responde después de una breve pausa dramática
      setTimeout(() => {
        this.playAiCard();
      }, 1000);
      return;
    } else {
      document.getElementById('siege-waiting').classList.add('hidden');
    }
    
    // Dibujar cartas físicamente
    activeHand.forEach(card => {
      const cardEl = document.createElement('div');
      cardEl.className = `card-item card-type-${card.type}`;
      cardEl.innerHTML = `
        <span class="card-name">${card.name}</span>
        <span class="card-icon">${card.icon}</span>
        <span class="card-desc">${card.desc}</span>
      `;
      
      cardEl.addEventListener('click', () => {
        audio.playCardSlideSFX();
        this.selectCard(card);
      });
      
      handContainer.appendChild(cardEl);
    });
  }

  // Procesa la selección de una carta
  selectCard(card) {
    if (this.isResolving) return;
    
    const activeUnitTeam = this.attackerUnit.owner;
    
    if (this.game.gameMode === 'local') {
      if (!this.selectedAttackerCard) {
        this.selectedAttackerCard = card;
        // Remover de la mano
        this.attackerHand = this.attackerHand.filter(c => c.id !== card.id);
        this.addLogEntry(`[Atacante] ha elegido una carta boca abajo.`, 'system');
        this.renderHand();
      } else if (!this.selectedDefenderCard) {
        this.selectedDefenderCard = card;
        this.defenderHand = this.defenderHand.filter(c => c.id !== card.id);
        this.addLogEntry(`[Defensor] ha elegido una carta boca abajo.`, 'system');
        this.resolveRound();
      }
    } else if (this.game.gameMode === 'vs_ai') {
      if (activeUnitTeam === 'red') {
        // Humano es Atacante
        this.selectedAttackerCard = card;
        this.attackerHand = this.attackerHand.filter(c => c.id !== card.id);
        this.renderHand(); // Esto desencadenará la elección de la IA
      } else {
        // Humano es Defensor
        this.selectedDefenderCard = card;
        this.defenderHand = this.defenderHand.filter(c => c.id !== card.id);
        this.renderHand(); // Esto desencadenará la elección de la IA
      }
    } else if (this.game.gameMode === 'online') {
      // Enviar selección de carta al servidor online
      const myTeam = this.game.connection.myTeam;
      const isAttacker = myTeam === activeUnitTeam;
      
      this.game.connection.sendCardChoice(card, isAttacker);
      
      // Eliminar de nuestra mano local
      if (isAttacker) {
        this.selectedAttackerCard = card;
        this.attackerHand = this.attackerHand.filter(c => c.id !== card.id);
      } else {
        this.selectedDefenderCard = card;
        this.defenderHand = this.defenderHand.filter(c => c.id !== card.id);
      }
      
      document.getElementById('siege-hand').innerHTML = `<p class="siege-waiting-msg">Esperando al otro jugador...</p>`;
    }
  }

  // Permite a la IA jugar su carta en su turno correspondiente
  playAiCard() {
    const activeUnitTeam = this.attackerUnit.owner;
    const oppSpecialTemplate = activeUnitTeam === 'red' ? this.attackerUnit.specialCard : null; // Si la IA defiende, conoce el especial del atacante
    
    if (activeUnitTeam === 'red') {
      // IA es Defensor
      const card = this.ai.selectCard(
        this.defenderHand,
        this.attackerDiscards,
        this.attackerUnit.specialCard,
        false, // No es atacante
        this.defenderHearts,
        this.attackerHp
      );
      this.selectedDefenderCard = card;
      this.defenderHand = this.defenderHand.filter(c => c.id !== card.id);
    } else {
      // IA es Atacante
      const card = this.ai.selectCard(
        this.attackerHand,
        this.defenderDiscards,
        null, // No aplica especial fijo para estatua
        true, // Es atacante
        this.attackerHp,
        this.defenderHearts
      );
      this.selectedAttackerCard = card;
      this.attackerHand = this.attackerHand.filter(c => c.id !== card.id);
    }
    
    this.resolveRound();
  }

  // Sincroniza la revelación online de cartas desde el servidor
  setOnlineCardChoice(card, isAttacker) {
    if (isAttacker) {
      this.selectedAttackerCard = card;
    } else {
      this.selectedDefenderCard = card;
    }
    
    if (this.selectedAttackerCard && this.selectedDefenderCard) {
      this.resolveRound();
    }
  }

  // Resuelve la ronda de cartas simultáneas con animaciones y efectos de sonido
  resolveRound() {
    this.isResolving = true;
    
    const cardSlotAttacker = document.getElementById('card-slot-attacker');
    const cardSlotDefender = document.getElementById('card-slot-defender');
    
    // Mostrar cartas en la arena central
    cardSlotAttacker.textContent = `${this.selectedAttackerCard.icon} ${this.selectedAttackerCard.name}`;
    cardSlotAttacker.classList.add('active-card');
    cardSlotAttacker.classList.remove('empty');
    
    cardSlotDefender.textContent = `${this.selectedDefenderCard.icon} ${this.selectedDefenderCard.name}`;
    cardSlotDefender.classList.add('active-card');
    cardSlotDefender.classList.remove('empty');
    
    // Objeto temporal de estado de combate para efectos de cartas
    const combatState = {
      attackerCard: this.selectedAttackerCard,
      defenderCard: this.selectedDefenderCard,
      attackerHpInstantDamage: 0,
      defenderHpInstantDamage: 0,
      ignoreBasicShields: false,
      cancelOpponentSpecial: false,
      spartanBlockEffect: null,
      mageSummon: null,
      mageDomoActive: false,
      priestHeal: null,
      necroRevive: null,
      spiritExplosion: null,
      statueBlockEffect: null,
      crystalMirrorEffect: null,
      log: []
    };
    
    // 1. Ejecutar efectos de cartas especiales antes de resolver valores
    if (this.selectedAttackerCard.effect) {
      this.selectedAttackerCard.effect(combatState, true);
    }
    if (this.selectedDefenderCard.effect) {
      this.selectedDefenderCard.effect(combatState, false);
    }
    
    // Volcar logs de efectos especiales
    combatState.log.forEach(msg => this.addLogEntry(msg, 'system'));
    
    // Daños directos/instantáneos antes de resolver el choque
    if (combatState.attackerHpInstantDamage > 0) {
      this.attackerHp -= combatState.attackerHpInstantDamage;
      this.attackerPenaltyDamage += combatState.attackerHpInstantDamage;
      this.addLogEntry(`¡Atacante recibe ${combatState.attackerHpInstantDamage} daño instantáneo!`, 'hit');
    }
    if (combatState.defenderHpInstantDamage > 0) {
      // Daño instantáneo a la estatua
      this.defenderHearts = Math.max(0, this.defenderHearts - 1);
      this.addLogEntry(`¡Estatua recibe 1 corazón de daño instantáneo!`, 'hit');
    }
    
    // 2. Resolver los valores numéricos y reglas de choque
    let atkCardVal = this.selectedAttackerCard.value;
    let defCardVal = this.selectedDefenderCard.value;
    
    // Sumar mejoras de habilidades moradas al ataque de la unidad
    if (this.selectedAttackerCard.type === 'atk') {
      atkCardVal += this.attackerUnit.getDamageBonus();
      if (this.attackerUnit.getDamageBonus() > 0) {
        this.addLogEntry(`+${this.attackerUnit.getDamageBonus()} daño adicional por mejora de Fuerza.`, 'system');
      }
    }
    
    // Aplicar cancelación del Lobo
    if (combatState.cancelOpponentSpecial) {
      defCardVal = 0; // La defensa especial queda en 0
    }
    
    let resolvedDamageToDefender = 0;
    let resolvedDamageToAttacker = 0;
    
    const cardA = this.selectedAttackerCard;
    const cardD = this.selectedDefenderCard;
    
    if (cardA.type === 'atk' && cardD.type === 'def') {
      // Choque Ataque vs Defensa
      const isDomo = cardD.id === 'dome' || combatState.mageDomoActive || cardD.id === 'spec_statue_red';
      const isMirror = cardD.id === 'mirror' || cardD.id === 'spec_statue_blue';
      
      if (isDomo) {
        // Bloqueo total
        audio.playBlockSFX();
        this.addLogEntry(`[Domo] El defensor bloquea todo el daño sin esfuerzo.`, 'block');
        
        // Efecto estatua roja / spartan block
        if (cardD.id === 'spec_statue_red' && cardA.value >= 2) {
          resolvedDamageToAttacker = 1;
          this.addLogEntry(`¡Defensa Real inflige 1 daño de castigo por ataque severo!`, 'hit');
        }
      } else if (isMirror) {
        // Reflejo de daño
        audio.playPenaltySFX();
        resolvedDamageToAttacker = atkCardVal;
        this.addLogEntry(`[Espejo] ¡El ataque de ${atkCardVal} se refleja de vuelta al Atacante!`, 'hit');
        
        // Efecto estatua azul cristal
        if (cardD.id === 'spec_statue_blue') {
          resolvedDamageToAttacker += 1;
          this.addLogEntry(`¡Escudo de Cristal inflige 1 daño de castigo extra!`, 'hit');
        }
      } else {
        // Escudo básico
        let shieldVal = combatState.ignoreBasicShields ? 0 : defCardVal;
        if (combatState.ignoreBasicShields && defCardVal > 0) {
          this.addLogEntry(`¡El Guerrero atraviesa el Escudo ordinario!`, 'system');
        }
        
        const netDmg = Math.max(0, atkCardVal - shieldVal);
        if (netDmg > 0) {
          audio.playHitSFX();
          resolvedDamageToDefender = netDmg;
          this.addLogEntry(`¡Ataque exitoso! Hace ${netDmg} daño a la Estatua.`, 'hit');
        } else {
          audio.playBlockSFX();
          this.addLogEntry(`Ataque completamente bloqueado por Escudo.`, 'block');
        }
      }
    } 
    else if (cardA.type === 'atk' && cardD.type === 'atk') {
      // Choque Ataque vs Ataque (Ambos reciben daño)
      audio.playHitSFX();
      resolvedDamageToDefender = atkCardVal;
      resolvedDamageToAttacker = defCardVal;
      this.addLogEntry(`¡Intercambio de Golpes! Atacante recibe ${defCardVal} daño. Estatua recibe ${atkCardVal} daño.`, 'crit');
    } 
    else if (cardA.type === 'def' && cardD.type === 'atk') {
      // El defensor ataca, atacante intenta defenderse
      const isDomo = cardA.id === 'dome' || cardA.id === 'spec_spartan' || cardA.id === 'spec_priest' || cardA.id === 'spec_mage';
      const isMirror = cardA.id === 'mirror';
      
      if (isDomo) {
        audio.playBlockSFX();
        this.addLogEntry(`El Atacante bloquea el contraataque de la Estatua con Domo.`, 'block');
        
        if (cardA.id === 'spec_spartan' && cardD.value >= 2) {
          resolvedDamageToDefender = 1;
          this.addLogEntry(`¡El Espartano contraataca infligiendo 1 daño de castigo!`, 'hit');
        }
      } else if (isMirror) {
        audio.playPenaltySFX();
        resolvedDamageToDefender = defCardVal;
        this.addLogEntry(`[Espejo] ¡El contraataque de ${defCardVal} se refleja de vuelta a la Estatua!`, 'hit');
      } else {
        const netDmg = Math.max(0, defCardVal - cardA.value);
        if (netDmg > 0) {
          audio.playHitSFX();
          resolvedDamageToAttacker = netDmg;
          this.addLogEntry(`¡El contraataque impacta! El Atacante recibe ${netDmg} daño.`, 'hit');
        } else {
          audio.playBlockSFX();
          this.addLogEntry(`El Atacante bloquea con éxito el contraataque.`, 'block');
        }
      }
    } 
    else {
      // Ambos defienden
      this.addLogEntry(`Ambos jugadores adoptan una postura defensiva. Nada ocurre.`, 'system');
    }
    
    // Aplicar daños resultantes
    if (resolvedDamageToAttacker > 0) {
      this.attackerHp -= resolvedDamageToAttacker;
      this.attackerPenaltyDamage += resolvedDamageToAttacker;
    }
    
    if (resolvedDamageToDefender > 0) {
      // La estatua recibe daño real. Por defecto no pierde más de 1 corazón por asedio
      this.defenderHearts = Math.max(0, this.defenderHearts - 1);
    }
    
    // Efecto especial del Mago (Invocación si sobrevive al asalto)
    if (combatState.mageSummon && this.attackerHp > 0) {
      this.mageSummonActive = combatState.mageSummon; // Registrar que el mago invocará
    }
    
    // Efecto especial del Sacerdote (Cura 1 corazón a la estatua)
    if (combatState.priestHeal && resolvedDamageToDefender === 0 && this.defenderHearts < 6) {
      this.defenderHearts = Math.min(6, this.defenderHearts + 1);
      this.addLogEntry(`✨ ¡Milagro Celestial cura 1 corazón a la Estatua!`, 'block');
    }
    
    // Efecto del Espíritu de Fuego (Explosión se autodestruye al usarse e inflige daño)
    if (combatState.spiritExplosion) {
      this.attackerHp = 0; // Se autodestruye
      this.defenderHearts = Math.max(0, this.defenderHearts - 1);
      this.addLogEntry(`💥 ¡El Espíritu de Fuego explota causando daño masivo a la estatua!`, 'crit');
    }
    
    // Actualizar visualizaciones del HUD
    document.getElementById('siege-attacker-hp').textContent = `Vida: ${Math.max(0, this.attackerHp)}/${this.attackerMaxHp}`;
    document.getElementById('siege-defender-hp').textContent = `Corazones: ${this.defenderHearts}/6`;
    
    // Mover cartas a pila de descartes
    this.attackerDiscards.push(this.selectedAttackerCard.id);
    this.defenderDiscards.push(this.selectedDefenderCard.id);
    this.updateDiscardsUI();
    
    // Guardar si hubo ganancia de oro pendiente (Minero)
    if (combatState.pendingGoldReward && resolvedDamageToDefender > 0) {
      const rewardTeam = combatState.pendingGoldReward.player === 'attacker' ? this.attackerUnit.owner : this.defenderTeam;
      this.game.players[rewardTeam].gold += combatState.pendingGoldReward.amount;
      audio.playGoldIncomeSFX();
      this.addLogEntry(`💰 ¡El Minero desentierra ${combatState.pendingGoldReward.amount} de oro para su equipo!`, 'system');
    }
    
    // Comprobar si termina el asedio
    setTimeout(() => {
      this.checkSiegeEndConditions(combatState);
    }, 1500);
  }

  // Verifica las condiciones de finalización de asedio
  checkSiegeEndConditions(combatState) {
    const activeUnitTeam = this.attackerUnit.owner;
    
    let endSiege = false;
    let endReason = '';
    let attackerDied = this.attackerHp <= 0 || this.attackerPenaltyDamage >= 2;
    let statueDamaged = this.defenderHearts < this.game.players[this.defenderTeam].statueHp;
    
    if (statueDamaged) {
      endSiege = true;
      endReason = 'statue_damaged';
      this.addLogEntry(`💥 ¡La Estatua ha recibido daño real! El asedio termina.`, 'system');
    } else if (attackerDied) {
      endSiege = true;
      endReason = 'attacker_died';
      this.addLogEntry(`💀 El Atacante ha caído o recibido demasiado daño de castigo. El asedio termina.`, 'system');
    } else if (this.attackerHand.length === 0 && this.defenderHand.length === 0) {
      endSiege = true;
      endReason = 'out_of_cards';
      this.addLogEntry(`🃏 Se agotaron todas las cartas del asalto. El asedio termina.`, 'system');
    }
    
    if (endSiege) {
      this.finishSiege(endReason, combatState);
    } else {
      // Limpiar cartas del centro para la siguiente ronda
      this.selectedAttackerCard = null;
      this.selectedDefenderCard = null;
      this.clearArenaSlots();
      this.isResolving = false;
      this.renderHand();
    }
  }

  // Finaliza el minijuego de cartas y devuelve el juego al tablero principal
  finishSiege(reason, combatState) {
    const activeUnitTeam = this.attackerUnit.owner;
    const defenderPlayer = this.game.players[this.defenderTeam];
    
    // 1. Aplicar cambios definitivos a la vida de la estatua
    if (reason === 'statue_damaged') {
      audio.playAlarmSFX();
      
      // Reducir la salud de la estatua en el juego real
      defenderPlayer.statueHp = this.defenderHearts;
      
      // Lógica de compensación económica: perder 1 corazón otorga +2 Monedas
      defenderPlayer.gold += 2;
      this.game.addSystemLog(`Estatua ${this.defenderTeam} dañada. Dueño recibe +2🪙 de compensación.`);
    }
    
    // 2. Aplicar cambios a la unidad atacante
    if (this.attackerHp <= 0 || this.attackerPenaltyDamage >= 2) {
      // La unidad muere y se remueve
      this.game.removeUnit(this.attackerUnit);
      this.game.addSystemLog(`El ${this.attackerUnit.name} atacante ha muerto durante el asedio.`);
      
      // Nigromante Especial: Revivir aliado si el atacante muere
      if (combatState.necroRevive && this.defenderTeam === combatState.necroRevive) {
        this.game.reviveUnit(this.defenderTeam);
      }
    } else {
      // Sobrevive: actualizamos su HP en el tablero
      this.attackerUnit.hp = this.attackerHp;
      
      // Invocación del mago si sobrevive
      if (this.mageSummonActive) {
        this.game.spawnSummonedUnit(this.attackerUnit.owner, this.attackerUnit.position);
        this.mageSummonActive = null;
      }
    }
    
    // Limpiar variables de asedio
    this.selectedAttackerCard = null;
    this.selectedDefenderCard = null;
    this.isResolving = false;
    
    // Animación de salida lenta
    setTimeout(() => {
      this.overlay.classList.add('hidden');
      this.game.endSiegePhase();
    }, 2000);
  }

  updateDiscardsUI() {
    document.getElementById('attacker-discard-count').textContent = `${this.attackerDiscards.length}/9`;
    document.getElementById('defender-discard-count').textContent = `${this.defenderDiscards.length}/9`;
  }

  clearArenaSlots() {
    const cardSlotAttacker = document.getElementById('card-slot-attacker');
    const cardSlotDefender = document.getElementById('card-slot-defender');
    
    cardSlotAttacker.textContent = '?';
    cardSlotAttacker.className = 'card-slot empty';
    
    cardSlotDefender.textContent = '?';
    cardSlotDefender.className = 'card-slot empty';
  }
}
export default SiegeGame;
