# BAD GUYS — Unity Mobile Project

3D anime-fantasy action RPG for Android.

## Target
- Engine: Unity 6 LTS
- Render pipeline: URP
- Platform: Android
- Genre: 3D anime fantasy / open-world action RPG
- Monetization: none for the initial build
- Primary test device: Redmi Note 13 4G

## First vertical slice
1. Valeria starter zone
2. Third-person Leo controller
3. Touch controls
4. Camera
5. Five elemental abilities: Fire, Water, Wind, Lightning, Ice
6. Basic enemy and damage system
7. Quest trigger
8. Mobile performance profile

## Folder layout
`Assets/BADGUYS/Scripts/Core` — game bootstrap and data
`Assets/BADGUYS/Scripts/Player` — Leo movement and abilities
`Assets/BADGUYS/Scripts/Combat` — health/damage
`Assets/BADGUYS/Scripts/World` — world/quest hooks

## Setup
Create a new Unity 6 LTS 3D URP project named `BAD GUYS`, then copy the `Assets/BADGUYS` folder into it. The scripts are intentionally independent of third-party assets so the project can start cleanly.

Do not use Tilemap/RuleTile; this is a 3D project.
