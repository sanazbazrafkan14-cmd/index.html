using UnityEngine;

namespace BadGuys.World
{
    public class QuestTrigger : MonoBehaviour
    {
        [SerializeField] private string questId = "VALERIA_001";
        [SerializeField] private string objective = "Explore Valeria";

        public string QuestId => questId;
        public string Objective => objective;

        private void OnTriggerEnter(Collider other)
        {
            if (other.CompareTag("Player"))
                SendMessage("OnQuestTriggered", questId, SendMessageOptions.DontRequireReceiver);
        }
    }
}
