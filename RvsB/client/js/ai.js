/**
 * ai.js - Inteligencia Artificial para el Minijuego de Cartas (Asedio)
 * Contiene tres niveles de toma de decisiones: Fácil, Normal y Difícil.
 */

export class SiegeAI {
  constructor(difficulty) {
    this.difficulty = difficulty; // 'easy', 'normal', 'hard'
  }

  // Elige una carta para jugar basada en la dificultad y el estado actual del combate
  selectCard(myHand, opponentDiscards, opponentSpecialCardTemplate, myIsAttacker, myHp, oppHp) {
    if (myHand.length === 0) return null;
    if (myHand.length === 1) return myHand[0]; // Solo queda una opción

    switch (this.difficulty) {
      case 'easy':
        return this.selectRandom(myHand);
      case 'normal':
        return this.selectNormal(myHand, myHp, oppHp);
      case 'hard':
        return this.selectHard(myHand, opponentDiscards, opponentSpecialCardTemplate, myIsAttacker, myHp, oppHp);
      default:
        return this.selectRandom(myHand);
    }
  }

  // --- DIFICULTAD FÁCIL: Selección Aleatoria ---
  selectRandom(hand) {
    const idx = Math.floor(Math.random() * hand.length);
    return hand[idx];
  }

  // --- DIFICULTAD NORMAL: Pondera defensa si la salud es baja ---
  selectNormal(hand, myHp, oppHp) {
    // Si la salud propia es baja (1 HP para la unidad o <= 2 corazones para la estatua)
    const lowHealth = myHp <= 1 || (myHp <= 2 && oppHp > 2); // Ajustado para unidad o estatua
    
    if (lowHealth) {
      // Filtrar cartas de defensa
      const defCards = hand.filter(c => c.type === 'def');
      if (defCards.length > 0 && Math.random() < 0.7) {
        // 70% de probabilidad de usar defensa
        return this.selectRandom(defCards);
      }
    }
    
    // Si no, juega normal (50% ataque / 50% defensa)
    return this.selectRandom(hand);
  }

  // --- DIFICULTAD DIFÍCIL: Inferencia probabilística por descartes ---
  selectHard(hand, opponentDiscards, opponentSpecialCardTemplate, myIsAttacker, myHp, oppHp) {
    // 1. Reconstruir la mano restante del oponente
    // El mazo total del oponente son las 8 básicas + la especial del personaje/estatua
    const opponentFullDeck = [
      { id: 'shield_1', type: 'def', value: 1 },
      { id: 'shield_2', type: 'def', value: 1 },
      { id: 'dmg_base', type: 'atk', value: 1 },
      { id: 'dmg_sev_1', type: 'atk', value: 2 },
      { id: 'dmg_sev_2', type: 'atk', value: 2 },
      { id: 'dmg_crit', type: 'atk', value: 3 },
      { id: 'dome', type: 'def', value: 99 },
      { id: 'mirror', type: 'def', value: 0 }
    ];
    
    if (opponentSpecialCardTemplate) {
      opponentFullDeck.push({
        id: opponentSpecialCardTemplate.id,
        type: opponentSpecialCardTemplate.type,
        value: opponentSpecialCardTemplate.value
      });
    }

    // Filtrar las cartas que ya han sido descartadas (jugadas)
    const opponentRemainingHand = [...opponentFullDeck];
    opponentDiscards.forEach(discardedId => {
      const idx = opponentRemainingHand.findIndex(c => c.id === discardedId);
      if (idx !== -1) {
        opponentRemainingHand.splice(idx, 1);
      }
    });

    // Si no quedan cartas estimadas, recurrir a aleatorio
    if (opponentRemainingHand.length === 0) {
      return this.selectRandom(hand);
    }

    // 2. Evaluar cada una de nuestras cartas disponibles
    // Le asignamos un "puntaje esperado" a cada carta de nuestra mano contra la mano del oponente
    let bestCard = hand[0];
    let bestScore = -999;

    hand.forEach(myCard => {
      let totalPayoff = 0;

      opponentRemainingHand.forEach(oppCard => {
        let payoff = 0; // Ganancia neta para mí en este enfrentamiento individual
        
        // Simular el resultado
        if (myCard.type === 'atk' && oppCard.type === 'def') {
          // Yo ataco, rival defiende
          if (oppCard.id === 'dome' || oppCard.id === 'spec_spartan' || oppCard.id === 'spec_priest' || oppCard.id === 'spec_mage') {
            payoff = 0; // Bloqueado
          } else if (oppCard.id === 'mirror') {
            // El espejo me refleja el daño
            payoff = -myCard.value; 
          } else {
            // Escudo normal
            const netDmg = Math.max(0, myCard.value - oppCard.value);
            payoff = netDmg; // Daño neto infligido
          }
        } 
        else if (myCard.type === 'def' && oppCard.type === 'atk') {
          // Yo defiendo, rival ataca
          if (myCard.id === 'dome' || myCard.id === 'spec_spartan' || myCard.id === 'spec_priest' || myCard.id === 'spec_mage') {
            payoff = 0; // Bloqueado
            if (myCard.id === 'spec_spartan' && oppCard.value >= 2) {
              payoff = 1; // Castigo adicional por espartano
            }
          } else if (myCard.id === 'mirror') {
            payoff = oppCard.value; // Le devuelvo su ataque
          } else {
            const netDmg = Math.max(0, oppCard.value - myCard.value);
            payoff = -netDmg; // Daño recibido
          }
        } 
        else if (myCard.type === 'atk' && oppCard.type === 'atk') {
          // Ambos atacamos (intercambio mutuo)
          payoff = myCard.value - oppCard.value;
        } 
        else {
          // Ambos defendemos
          payoff = 0;
        }

        // Ponderación de supervivencia: si un daño me mata, es extremadamente malo
        if (myCard.type === 'def' && oppCard.type === 'atk') {
          const netDmg = (myCard.id === 'dome' || myCard.id === 'mirror') ? 0 : Math.max(0, oppCard.value - myCard.value);
          if (netDmg >= myHp) {
            payoff -= 10; // Penalización enorme por morir
          }
        }

        totalPayoff += payoff;
      });

      const averageScore = totalPayoff / opponentRemainingHand.length;
      
      if (averageScore > bestScore) {
        bestScore = averageScore;
        bestCard = myCard;
      }
    });

    return bestCard;
  }
}
export default SiegeAI;
