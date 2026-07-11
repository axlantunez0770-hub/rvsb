/**
 * board.js - Renderizado del Tablero y Lógica de Movimiento/Rutas
 */

export class Board {
  constructor(canvasId, game) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.game = game; // Referencia al objeto principal del juego
    
    this.spacesCount = 87;
    this.cols = 22; // Columnas por fila
    this.boxSize = 48; // Tamaño de la casilla en px
    this.rowSpacing = 110; // Espacio vertical entre filas
    this.margin = { x: 50, y: 70 };
    
    // Coordenadas calculadas para las 87 casillas
    this.spaceCoords = [];
    this.calculateCoords();
    
    // Unidad seleccionada en el tablero para mover o mejorar
    this.selectedUnit = null;
    // Casillas válidas a las que la unidad seleccionada puede moverse
    this.validMoves = [];
    
    // Configuración de eventos de click en el canvas
    this.canvas.addEventListener('click', (e) => this.handleCanvasClick(e));
  }

  // Calcula las coordenadas X, Y de cada casilla del 1 al 87 en formato serpiente
  calculateCoords() {
    this.spaceCoords = [null]; // 1-indexed para emparejar con casillas 1 a 87
    
    for (let i = 1; i <= this.spacesCount; i++) {
      // Determina la fila (0 a 3)
      const rowIndex = Math.floor((i - 1) / this.cols);
      // Determina la columna dentro de la fila
      let colIndex = (i - 1) % this.cols;
      
      // En filas impares (1 y 3), invertimos el sentido (serpiente)
      if (rowIndex % 2 === 1) {
        colIndex = (this.cols - 1) - colIndex;
      }
      
      const x = this.margin.x + colIndex * (this.boxSize + 6);
      const y = this.margin.y + rowIndex * (this.boxSize + this.rowSpacing);
      
      this.spaceCoords.push({ x, y, row: rowIndex });
    }
  }

  // Renderiza el tablero completo
  draw() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    // 1. Dibujar líneas de conexión entre casillas
    this.drawConnectionLines();
    
    // 2. Dibujar las casillas una por una
    for (let i = 1; i <= this.spacesCount; i++) {
      this.drawSpace(i);
    }
    
    // 3. Dibujar las estatuas
    this.drawStatues();
    
    // 4. Dibujar las unidades en el tablero
    this.drawUnits();
    
    // 5. Dibujar indicador de selección de unidad o casillas de movimiento
    this.drawSelectionOverlays();
  }

  // Dibuja las conexiones físicas entre casillas
  drawConnectionLines() {
    this.ctx.beginPath();
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    this.ctx.lineWidth = 6;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    
    for (let i = 1; i < this.spacesCount; i++) {
      const start = this.spaceCoords[i];
      const end = this.spaceCoords[i + 1];
      this.ctx.moveTo(start.x + this.boxSize / 2, start.y + this.boxSize / 2);
      this.ctx.lineTo(end.x + this.boxSize / 2, end.y + this.boxSize / 2);
    }
    this.ctx.stroke();
  }

  // Dibuja una casilla individual con sus respectivos tintes y adornos
  drawSpace(index) {
    const coord = this.spaceCoords[index];
    const x = coord.x;
    const y = coord.y;
    
    let isRedKingdom = index >= 1 && index <= 7;
    let isBlueKingdom = index >= 81 && index <= 87;
    let isCentralGenerator = index === 44;
    
    // Estilos de fondo según el tipo de casilla
    if (isRedKingdom) {
      this.ctx.fillStyle = 'rgba(255, 62, 62, 0.15)';
      this.ctx.strokeStyle = 'rgba(255, 62, 62, 0.4)';
    } else if (isBlueKingdom) {
      this.ctx.fillStyle = 'rgba(59, 130, 246, 0.15)';
      this.ctx.strokeStyle = 'rgba(59, 130, 246, 0.4)';
    } else if (isCentralGenerator) {
      this.ctx.fillStyle = 'rgba(255, 215, 0, 0.25)';
      this.ctx.strokeStyle = 'rgba(255, 215, 0, 0.8)';
    } else {
      this.ctx.fillStyle = 'rgba(30, 30, 45, 0.6)';
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    }
    
    this.ctx.lineWidth = 2;
    
    // Dibujar rectángulo de casilla con bordes redondeados
    this.drawRoundedRect(x, y, this.boxSize, this.boxSize, 6);
    this.ctx.fill();
    this.ctx.stroke();
    
    // Dibujar el número de casilla (muy sutil)
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    this.ctx.font = '9px Outfit';
    this.ctx.textAlign = 'center';
    this.ctx.fillText(index.toString(), x + this.boxSize / 2, y + 12);
    
    // Detalle visual para el Generador de Oro central
    // Detalle visual para el Generador de Oro central
    if (isCentralGenerator) {
      this.ctx.fillStyle = '#ffd700';
      this.ctx.font = '14px Outfit';
      this.ctx.fillText('🪙', x + this.boxSize / 2, y + 32);
    }

    // Detalle visual para vetas de oro del minero (4, 7, 81, 84)
    if (index === 4 || index === 7 || index === 81 || index === 84) {
      this.ctx.fillStyle = '#d4af37';
      this.ctx.font = '10px Outfit';
      this.ctx.fillText('✨⛏️', x + this.boxSize / 2, y + this.boxSize - 6);
    }
  }

  // Dibuja las estatuas como monumentos fijos en el mapa
  drawStatues() {
    // Estatua Roja (Casilla 4)
    const redCoord = this.spaceCoords[4];
    this.drawStatueGraphic(redCoord.x, redCoord.y, '🏰🔴', 'Red');
    
    // Estatua Azul (Casilla 84)
    const blueCoord = this.spaceCoords[84];
    this.drawStatueGraphic(blueCoord.x, blueCoord.y, '🏰🔵', 'Blue');
  }

  drawStatueGraphic(x, y, emoji, type) {
    // Dibujar un círculo dorado brillante de fondo
    this.ctx.beginPath();
    this.ctx.arc(x + this.boxSize / 2, y + this.boxSize / 2, this.boxSize / 2 + 2, 0, Math.PI * 2);
    this.ctx.fillStyle = type === 'Red' ? 'rgba(255, 62, 62, 0.2)' : 'rgba(59, 130, 246, 0.2)';
    this.ctx.strokeStyle = '#ffd700';
    this.ctx.lineWidth = 2;
    this.ctx.fill();
    this.ctx.stroke();
    
    this.ctx.font = '22px Outfit';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(emoji, x + this.boxSize / 2, y + this.boxSize / 2);
  }

  // Renderiza todas las unidades vivas de ambos equipos
  drawUnits() {
    this.game.units.forEach(unit => {
      const coord = this.spaceCoords[unit.position];
      if (!coord) return;
      
      const x = coord.x + this.boxSize / 2;
      const y = coord.y + this.boxSize / 2;
      
      // Dibujar círculo del color del equipo
      this.ctx.beginPath();
      this.ctx.arc(x, y, 16, 0, Math.PI * 2);
      this.ctx.fillStyle = unit.owner === 'red' ? '#ff3e3e' : '#3b82f6';
      this.ctx.strokeStyle = '#fff';
      this.ctx.lineWidth = 1.5;
      this.ctx.fill();
      this.ctx.stroke();
      
      // Dibujar emoji de la unidad
      this.ctx.font = '16px Outfit';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(unit.icon, x, y);

      // Mostrar indicador si lleva oro
      if (unit.hasGold) {
        this.ctx.font = '12px Outfit';
        this.ctx.fillText('🪙', x + 12, y - 12);
      }
      
      // Dibujar barras de vida pequeñas debajo
      this.drawUnitHpBar(x, y + 20, unit);
      
      // Dibujar mejoras (Habilidades moradas) arriba a la derecha si tiene
      if (unit.upgrades.length > 0) {
        this.drawUnitUpgrades(x + 12, y - 12, unit);
      }
    });
  }

  // Dibuja una mini barra de HP debajo de la unidad
  drawUnitHpBar(x, y, unit) {
    const width = 24;
    const height = 4;
    const hpPercent = unit.hp / unit.maxHp;
    
    this.ctx.fillStyle = '#444';
    this.ctx.fillRect(x - width / 2, y - height / 2, width, height);
    
    this.ctx.fillStyle = '#10b981'; // Verde para vida
    this.ctx.fillRect(x - width / 2, y - height / 2, width * hpPercent, height);
  }

  // Dibuja indicadores morados de habilidades mejoradas
  drawUnitUpgrades(x, y, unit) {
    unit.upgrades.forEach((upg, idx) => {
      this.ctx.beginPath();
      this.ctx.arc(x + idx * 6, y, 4, 0, Math.PI * 2);
      this.ctx.fillStyle = '#9d4edd'; // Púrpura
      this.ctx.strokeStyle = '#fff';
      this.ctx.lineWidth = 0.5;
      this.ctx.fill();
      this.ctx.stroke();
    });
  }

  // Renderiza halos de selección y posibles destinos de movimiento
  drawSelectionOverlays() {
    // 1. Dibujar halo sobre la unidad seleccionada
    if (this.selectedUnit) {
      const coord = this.spaceCoords[this.selectedUnit.position];
      this.ctx.beginPath();
      this.ctx.arc(coord.x + this.boxSize / 2, coord.y + this.boxSize / 2, 22, 0, Math.PI * 2);
      this.ctx.strokeStyle = '#ffd700';
      this.ctx.lineWidth = 2.5;
      this.ctx.setLineDash([4, 4]); // Línea punteada animada
      this.ctx.stroke();
      this.ctx.setLineDash([]); // Reset
    }
    
    // 2. Iluminar casillas destino de movimiento
    this.validMoves.forEach(spaceIndex => {
      const coord = this.spaceCoords[spaceIndex];
      this.ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
      this.ctx.strokeStyle = '#10b981';
      this.ctx.lineWidth = 2.5;
      this.drawRoundedRect(coord.x + 2, coord.y + 2, this.boxSize - 4, this.boxSize - 4, 6);
      this.ctx.fill();
      this.ctx.stroke();
    });
  }

  // --- LÓGICA DE MOVIMIENTO Y COLISIONES (PATHFINDING 1D) ---
  
  calculateValidMoves(unit, steps) {
    this.validMoves = [];
    if (!unit || steps <= 0) return;
    
    // Las direcciones en las que puede moverse
    const directions = [1, -1]; // Adelante (1) o Atrás (-1)
    
    directions.forEach(dir => {
      // Regla específica del Minero: No puede salir de las casillas de su reino
      if (unit.type === 'miner') {
        if (unit.owner === 'red') {
          // El Minero Rojo solo puede estar entre las casillas 1 y 7.
          // Si va adelante (dir === 1) y excede 7, esta dirección queda bloqueada.
          if (dir === 1 && unit.position + steps > 7) {
            return;
          }
        } else if (unit.owner === 'blue') {
          // El Minero Azul solo puede estar entre 81 y 87.
          // Si va adelante (dir === -1) y baja de 81, esta dirección queda bloqueada.
          if (dir === -1 && unit.position - steps < 81) {
            return;
          }
        }
      }

      let currentPos = unit.position;
      let blocked = false;
      
      for (let i = 1; i <= steps; i++) {
        const nextPos = currentPos + dir;
        
        // Validar límites del circuito (1 a 87)
        if (nextPos < 1 || nextPos > this.spacesCount) {
          blocked = true;
          break;
        }
        
        // Regla: Las unidades enemigas actúan como muros impenetrables
        const unitAtNext = this.game.getUnitAt(nextPos);
        if (unitAtNext && unitAtNext.owner !== unit.owner) {
          blocked = true;
          break;
        }
        
        // Las estatuas actúan como muros impenetrables (no se puede pasar a través de ellas)
        if (nextPos === 4 || nextPos === 84) {
          blocked = true;
          break;
        }
        
        currentPos = nextPos;
      }
      
      if (!blocked) {
        // Al final del camino, verificar que la casilla de destino no esté ocupada por otra de nuestras unidades
        const unitAtDest = this.game.getUnitAt(currentPos);
        if (!unitAtDest || unitAtDest.owner !== unit.owner) {
          this.validMoves.push(currentPos);
        }
      }
    });

    // Regla de volver a la primera casilla si se pasan de la cantidad necesaria (para unidades que NO son el minero)
    if (unit.type !== 'miner') {
      if (unit.owner === 'red' && unit.position + steps > 87) {
        const unitAtSpawn = this.game.getUnitAt(1);
        if (!unitAtSpawn || unitAtSpawn.owner !== 'red') {
          this.validMoves.push(1);
        }
      } else if (unit.owner === 'blue' && unit.position - steps < 1) {
        const unitAtSpawn = this.game.getUnitAt(87);
        if (!unitAtSpawn || unitAtSpawn.owner !== 'blue') {
          this.validMoves.push(87);
        }
      }
    }
  }

  // Maneja clicks en el canvas para seleccionar o mover unidades
  handleCanvasClick(e) {
    if (this.game.gameState !== 'BOARD_GAME' || this.game.isOnlineMoving) return;
    
    // Obtener coordenadas locales
    const rect = this.canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
    const clickY = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
    
    // Encontrar qué casilla fue clickeada
    let clickedSpaceIndex = -1;
    for (let i = 1; i <= this.spacesCount; i++) {
      const coord = this.spaceCoords[i];
      if (
        clickX >= coord.x &&
        clickX <= coord.x + this.boxSize &&
        clickY >= coord.y &&
        clickY <= coord.y + this.boxSize
      ) {
        clickedSpaceIndex = i;
        break;
      }
    }
    
    if (clickedSpaceIndex === -1) return;
    
    // Si la casilla clickeada está en los destinos válidos, realizar movimiento
    if (this.validMoves.includes(clickedSpaceIndex)) {
      this.game.moveUnit(this.selectedUnit, clickedSpaceIndex);
      this.selectedUnit = null;
      this.validMoves = [];
      this.draw();
      return;
    }
    
    // Si no es un movimiento, seleccionar la unidad de la casilla (debe ser del equipo activo)
    const unit = this.game.getUnitAt(clickedSpaceIndex);
    if (unit && unit.owner === this.game.activePlayer) {
      if (this.game.hasRolled && !this.game.hasMoved) {
        this.selectedUnit = unit;
        this.calculateValidMoves(unit, this.game.diceValue);
      } else {
        // Selección simple para ver mejoras
        this.selectedUnit = unit;
        this.validMoves = [];
      }
      this.game.updateUpgradeButtons();
    } else {
      this.selectedUnit = null;
      this.validMoves = [];
      this.game.updateUpgradeButtons();
    }
    this.draw();
  }

  // Utilidad para dibujar rectángulos redondeados
  drawRoundedRect(x, y, width, height, radius) {
    this.ctx.beginPath();
    this.ctx.moveTo(x + radius, y);
    this.ctx.lineTo(x + width - radius, y);
    this.ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    this.ctx.lineTo(x + width, y + height - radius);
    this.ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    this.ctx.lineTo(x + radius, y + height);
    this.ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    this.ctx.lineTo(x, y + radius);
    this.ctx.quadraticCurveTo(x, y, x + radius, y);
    this.ctx.closePath();
  }
}
export default Board;
