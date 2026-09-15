using System.Collections.Generic;
using UnityEngine;
using BadGuys.Combat;

namespace BadGuys.Player
{
    public class LeoAbilities : MonoBehaviour
    {
        [SerializeField] private float abilityCooldown = 0.75f;
        private readonly Dictionary<Element, float> cooldowns = new();

        public bool TryCast(Element element)
        {
            if (element == Element.None) return false;
            if (cooldowns.TryGetValue(element, out float until) && Time.time < until) return false;
            cooldowns[element] = Time.time + abilityCooldown;
            SendMessage("OnElementCast", element, SendMessageOptions.DontRequireReceiver);
            return true;
        }
    }
}
