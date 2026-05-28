'use client'
import { useRef, Suspense, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Environment, ContactShadows, Html } from '@react-three/drei'
import * as THREE from 'three'

function ClothingBox({ color = '#C9A84C', label = 'Product' }: { color?: string; label?: string }) {
  const meshRef = useRef<THREE.Mesh>(null)
  const [hovered, setHovered] = useState(false)

  useFrame((state) => {
    if (!meshRef.current) return
    meshRef.current.rotation.y = state.clock.elapsedTime * 0.4
    meshRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.06
    const s = hovered ? 1.08 : 1
    meshRef.current.scale.lerp(new THREE.Vector3(s, s, s), 0.1)
  })

  return (
    <group>
      {/* Main garment shape */}
      <mesh
        ref={meshRef}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        castShadow
      >
        <boxGeometry args={[1.4, 1.8, 0.18]} />
        <meshStandardMaterial color={color} roughness={0.55} metalness={0.05} />
      </mesh>
      {/* Collar */}
      <mesh position={[0, 1.0, 0.1]} rotation={[0.15, 0, 0]}>
        <torusGeometry args={[0.28, 0.07, 12, 32, Math.PI]} />
        <meshStandardMaterial color={color} roughness={0.4} />
      </mesh>
      {/* Left sleeve */}
      <mesh position={[-0.95, 0.3, 0]} rotation={[0, 0, 0.55]}>
        <cylinderGeometry args={[0.22, 0.18, 0.9, 16]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {/* Right sleeve */}
      <mesh position={[0.95, 0.3, 0]} rotation={[0, 0, -0.55]}>
        <cylinderGeometry args={[0.22, 0.18, 0.9, 16]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      {/* Label tag */}
      <Html position={[0, -1.2, 0.2]} center>
        <div style={{
          background: 'rgba(0,0,0,0.75)',
          color: '#fff',
          padding: '4px 12px',
          borderRadius: 4,
          fontSize: 11,
          fontFamily: 'Jost, sans-serif',
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
          letterSpacing: '0.08em'
        }}>
          {label}
        </div>
      </Html>
    </group>
  )
}

function LoadingSpinner() {
  return (
    <Html center>
      <div style={{
        width: 40, height: 40,
        border: '3px solid rgba(201,168,76,0.3)',
        borderTop: '3px solid #C9A84C',
        borderRadius: '50%',
        animation: 'spin 0.9s linear infinite'
      }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </Html>
  )
}

interface Product3DViewerProps {
  productName: string
  productColor?: string
  badge?: string
}

export default function Product3DViewer({ productName, productColor = '#C9A84C', badge }: Product3DViewerProps) {
  const badgeColors: Record<string, string> = {
    New: '#16a34a', Sale: '#dc2626', Hot: '#ea580c'
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: 'linear-gradient(135deg,#f8f5f0 0%,#ede8e0 100%)' }}>
      {badge && badge !== 'None' && (
        <div style={{
          position: 'absolute', top: 14, left: 14, zIndex: 10,
          background: badgeColors[badge] || '#888',
          color: '#fff', padding: '3px 10px', borderRadius: 3,
          fontSize: 10, fontWeight: 600, letterSpacing: '0.1em',
          fontFamily: 'Jost, sans-serif'
        }}>
          {badge.toUpperCase()}
        </div>
      )}
      <div style={{
        position: 'absolute', bottom: 14, right: 14, zIndex: 10,
        background: 'rgba(0,0,0,0.5)', color: '#fff',
        padding: '4px 10px', borderRadius: 3,
        fontSize: 10, fontFamily: 'Jost, sans-serif', letterSpacing: '0.05em'
      }}>
        🔄 Drag to rotate
      </div>
      <Canvas
        shadows
        camera={{ position: [0, 0, 4.5], fov: 42 }}
        style={{ width: '100%', height: '100%' }}
        gl={{ antialias: true }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 8, 5]} intensity={1.2} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-5, 2, -2]} intensity={0.4} color="#f0e8d8" />
        <Suspense fallback={<LoadingSpinner />}>
          <ClothingBox color={productColor} label={productName} />
          <ContactShadows position={[0, -1.6, 0]} opacity={0.3} scale={6} blur={2} far={2} />
          <Environment preset="city" />
        </Suspense>
        <OrbitControls
          enableZoom={true}
          enablePan={false}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 1.6}
          minDistance={2.5}
          maxDistance={7}
        />
      </Canvas>
    </div>
  )
}
