using UnityEngine;

namespace BadGuys.Core
{
    public class BadGuysBootstrap : MonoBehaviour
    {
        public static BadGuysBootstrap Instance { get; private set; }
        public string WorldName => "Valeria";
        public bool MonetizationEnabled => false;

        private void Awake()
        {
            if (Instance != null && Instance != this) { Destroy(gameObject); return; }
            Instance = this;
            DontDestroyOnLoad(gameObject);
            Application.targetFrameRate = 60;
            QualitySettings.vSyncCount = 0;
        }
    }
}
