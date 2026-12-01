import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';

const Palette = {
  ink: '#212124',
  accent: '#D9FA4B',
};

export default function CountdownScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ modeTitle?: string }>();
  const modeTitle = params.modeTitle || '바로 러닝';

  const [count, setCount] = useState(3);
  const scaleAnim = useRef(new Animated.Value(0.75)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    scaleAnim.setValue(0.75);
    opacityAnim.setValue(0);

    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();

    if (count === 1) {
      const goTimer = setTimeout(() => {
        router.replace({
          pathname: '/running' as any,
          params: { modeTitle },
        });
      }, 900);
      return () => clearTimeout(goTimer);
    }

    const timer = setTimeout(() => {
      setCount((prev) => prev - 1);
    }, 900);

    return () => clearTimeout(timer);
  }, [count]);

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Animated.View
        style={[
          styles.numberWrap,
          {
            opacity: opacityAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <Text style={styles.countText}>{count}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    fontSize: 150,
    fontWeight: '900',
    color: Palette.ink,
    letterSpacing: -2,
  },
});