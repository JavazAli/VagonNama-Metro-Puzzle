import unittest
import numpy as np
from peak import WOMEN, TRAINS
from peak_study import Scenario, inputs, execute, design, validate_reference, comparison, available_spaces
from peak_engine import METRICS

class TestPeak(unittest.TestCase):
    def test_bad_shares(self):
        for shares in ((.3,.3,.3),(1,-.5,.5),(1,0)):
            with self.assertRaises(ValueError):
                Scenario("x","test",shares=shares)

    def test_configuration(self):
        for c in design():
            self.assertEqual(c.rooms().sum(),c.capacity)
            self.assertEqual(c.weights().shape,(3,3))

    def test_reproducibility(self):
        c = Scenario("x","test",reps=5)
        np.testing.assert_array_equal(execute(c,inputs(c)),execute(c,inputs(c)))

    def test_access_and_capacity(self):
        c = Scenario("x","test",eligibility=0,reps=8)
        draws = inputs(c)
        r = execute(c,draws)
        for key in ("special_moves","special_misses","eligible_new"):
            self.assertFalse(r[:,:,METRICS.index(key)].any())
        for j in np.flatnonzero(WOMEN):
            self.assertFalse(r[:,:,METRICS.index(f"peak_{j+1}")].any())
        supply = available_spaces(c,draws[2])
        expected = supply[:,:,WOMEN].sum(axis=(1,2))
        np.testing.assert_array_equal(r[:,:,METRICS.index("special_unused")],np.tile(expected[:,None],(1,3)))
        for k in range(3):
            np.testing.assert_allclose(r[:,k,9]-r[:,k,0]+r[:,k,4],supply.sum(axis=(1,2)))
            np.testing.assert_allclose(r[:,k,1],r[:,k,36:39].sum(axis=1))

    def test_no_message(self):
        c = Scenario("x","test",error=1,reps=5)
        r = execute(c,inputs(c))
        np.testing.assert_array_equal(r[:,0],r[:,2])
        self.assertFalse(r[:,:,7].any())

    def test_reference(self):
        for c in design():
            if c.group=="reference":
                validate_reference(c,execute(c,inputs(c)))

    def test_classification(self):
        for delta,category in ((6,"positive"),(5,"neutral"),(-5,"neutral"),(-6,"negative")):
            self.assertEqual(comparison(np.ones(20)*10,np.ones(20)*(10-delta))["category"],category)

if __name__=="__main__":
    unittest.main()

