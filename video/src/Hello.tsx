import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';

export const Hello: React.FC = () => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 30], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <AbsoluteFill style={{background: '#fff', justifyContent: 'center', alignItems: 'center'}}>
      <h1 style={{fontSize: 120, fontFamily: 'sans-serif', opacity}}>Lookaboo</h1>
    </AbsoluteFill>
  );
};
