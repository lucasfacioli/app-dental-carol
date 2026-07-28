// src/components/SignatureCanvas.tsx
// Área de assinatura com o dedo ou Apple Pencil diretamente no iPad

import React, { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  PanResponder, Dimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Colors, Typography, Spacing, Radius, Shadows } from '../theme';

interface Point {
  x: number;
  y: number;
}

interface StrokePath {
  points: Point[];
  color: string;
  width: number;
}

interface Props {
  onSignatureChange: (base64: string | null) => void;
  width?: number;
  height?: number;
}

const CANVAS_HEIGHT = 200;

export default function SignatureCanvas({
  onSignatureChange,
  width,
  height = CANVAS_HEIGHT,
}: Props) {
  const canvasWidth = width || Dimensions.get('window').width - Spacing.base * 4;
  const [strokes, setStrokes] = useState<StrokePath[]>([]);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [hasSigned, setHasSigned] = useState(false);
  const canvasRef = useRef<View>(null);
  const canvasLayout = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Converte array de pontos para string de path SVG
  const pointsToPath = (points: Point[]): string => {
    if (points.length < 2) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      // Bézier suavizado
      const mid = {
        x: (points[i - 1].x + points[i].x) / 2,
        y: (points[i - 1].y + points[i].y) / 2,
      };
      d += ` Q ${points[i - 1].x} ${points[i - 1].y} ${mid.x} ${mid.y}`;
    }
    d += ` L ${points[points.length - 1].x} ${points[points.length - 1].y}`;
    return d;
  };

  const panResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,

    onPanResponderGrant: (evt) => {
      const { locationX, locationY } = evt.nativeEvent;
      setCurrentPoints([{ x: locationX, y: locationY }]);
      setHasSigned(true);
    },

    onPanResponderMove: (evt) => {
      const { locationX, locationY } = evt.nativeEvent;
      setCurrentPoints(prev => [...prev, { x: locationX, y: locationY }]);
    },

    onPanResponderRelease: () => {
      if (currentPoints.length > 1) {
        const newStroke: StrokePath = {
          points: [...currentPoints],
          color: Colors.textPrimary,
          width: 2.5,
        };
        const updatedStrokes = [...strokes, newStroke];
        setStrokes(updatedStrokes);
        // Gerar base64 simplificado (SVG como string)
        generateBase64(updatedStrokes);
      }
      setCurrentPoints([]);
    },
  });

  const generateBase64 = (strokeList: StrokePath[]) => {
    if (strokeList.length === 0) {
      onSignatureChange(null);
      return;
    }
    // Cria SVG string para salvar
    const paths = strokeList.map(s =>
      `<path d="${pointsToPath(s.points)}" stroke="${s.color}" stroke-width="${s.width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
    ).join('');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${height}">${paths}</svg>`;
    const base64 = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
    onSignatureChange(base64);
  };

  const handleClear = () => {
    setStrokes([]);
    setCurrentPoints([]);
    setHasSigned(false);
    onSignatureChange(null);
  };

  const allStrokes = currentPoints.length > 1
    ? [...strokes, { points: currentPoints, color: Colors.textPrimary, width: 2.5 }]
    : strokes;

  return (
    <View style={styles.container}>
      {/* Canvas */}
      <View
        ref={canvasRef}
        style={[styles.canvas, { width: canvasWidth, height }]}
        {...panResponder.panHandlers}
        onLayout={(e) => {
          canvasRef.current?.measure((x, y, w, h, px, py) => {
            canvasLayout.current = { x: px, y: py };
          });
        }}
      >
        <Svg width={canvasWidth} height={height} style={StyleSheet.absoluteFill}>
          {allStrokes.map((stroke, i) => (
            <Path
              key={i}
              d={pointsToPath(stroke.points)}
              stroke={stroke.color}
              strokeWidth={stroke.width}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </Svg>

        {/* Placeholder quando vazio */}
        {!hasSigned && (
          <View style={styles.placeholder}>
            <Text style={styles.placeholderIcon}>✍️</Text>
            <Text style={styles.placeholderText}>
              Assine aqui com o dedo ou Apple Pencil
            </Text>
          </View>
        )}
      </View>

      {/* Linha de assinatura */}
      <View style={styles.signatureLine}>
        <View style={styles.lineBar} />
        <Text style={styles.lineLabel}>Assinatura do paciente ou responsável</Text>
      </View>

      {/* Botões */}
      <View style={styles.actions}>
        <TouchableOpacity style={styles.clearBtn} onPress={handleClear}>
          <Text style={styles.clearBtnText}>🗑 Limpar assinatura</Text>
        </TouchableOpacity>
        {hasSigned && (
          <View style={styles.signedBadge}>
            <Text style={styles.signedText}>✓ Assinado</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },

  canvas: {
    backgroundColor: '#FAFBFC',
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    overflow: 'hidden',
    position: 'relative',
  },

  placeholder: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  placeholderIcon: { fontSize: 32, marginBottom: Spacing.sm, opacity: 0.3 },
  placeholderText: {
    color: Colors.textMuted,
    fontSize: Typography.sm,
    textAlign: 'center',
    opacity: 0.6,
  },

  signatureLine: {
    marginTop: Spacing.xs,
    alignItems: 'center',
  },
  lineBar: {
    width: '70%',
    height: 1,
    backgroundColor: Colors.textMuted,
    marginBottom: 4,
  },
  lineLabel: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    textAlign: 'center',
  },

  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  clearBtn: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.sm,
  },
  clearBtnText: {
    color: Colors.danger,
    fontSize: Typography.xs,
    fontWeight: Typography.medium,
  },
  signedBadge: {
    backgroundColor: Colors.successLight,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.success + '40',
  },
  signedText: {
    color: Colors.success,
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
  },
});
